import express from 'express';
import cors from 'cors';
import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { customAlphabet } from 'nanoid';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const nanoid = customAlphabet('0123456789abcdefghijklmnopqrstuvwxyz', 12);

// Directories and files
const DATA_DIR = path.join(__dirname, '..', 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const URLS_FILE = path.join(DATA_DIR, 'urls.json');
const BUGS_FILE = path.join(DATA_DIR, 'bugs.json');
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

// Middleware
// Security headers
app.use((req, res, next) => {
	res.setHeader('X-Content-Type-Options', 'nosniff');
	res.setHeader('X-Frame-Options', 'DENY');
	res.setHeader('X-XSS-Protection', '1; mode=block');
	next();
});

// CORS - allow all origins (configure via CORS_ORIGIN env var if needed)
const corsOptions = process.env.CORS_ORIGIN
	? { origin: process.env.CORS_ORIGIN.split(',').map(o => o.trim()) }
	: {};
app.use(cors(corsOptions));
app.use(express.json({ limit: '2mb' }));
app.use(express.static(PUBLIC_DIR, { index: 'index.html' }));

// Helpers
async function ensureFile(filePath, initialData) {
	try {
		await fs.access(filePath);
	} catch {
		await fs.mkdir(path.dirname(filePath), { recursive: true });
		await fs.writeFile(filePath, JSON.stringify(initialData, null, 2));
	}
}

async function ensureDataFiles() {
	await ensureFile(USERS_FILE, { users: {} });
	await ensureFile(URLS_FILE, []);
	await ensureFile(BUGS_FILE, []);
}

async function readJson(filePath, fallback) {
	try {
		const content = await fs.readFile(filePath, 'utf-8');
		return JSON.parse(content);
	} catch {
		return fallback;
	}
}

async function writeJson(filePath, data) {
	await fs.writeFile(filePath, JSON.stringify(data, null, 2));
}

function normalizeAssignedList(assignedTo) {
	if (!assignedTo) return [];
	const raw = Array.isArray(assignedTo) ? assignedTo.join(',') : String(assignedTo);
	return raw.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
}

function computePointsForSeverity(severity) {
	switch ((severity || '').toLowerCase()) {
		case 'low':
			return 5;
		case 'medium':
			return 10;
		case 'high':
			return 20;
		default:
			return 8; // default if missing
	}
}

// Routes
app.post('/api/users/login', async (req, res) => {
	const { username } = req.body || {};
	if (!username || typeof username !== 'string' || username.trim().length < 2) {
		return res.status(400).json({ error: 'Username is required (min 2 characters).' });
	}
	const users = await readJson(USERS_FILE, { users: {} });
	const key = username.trim().toLowerCase();
	if (!users.users[key]) {
		users.users[key] = {
			username: username.trim(),
			points: 0,
			bugsReported: 0,
			createdAt: new Date().toISOString(),
			lastSeenAt: new Date().toISOString()
		};
	} else {
		users.users[key].username = username.trim();
		users.users[key].lastSeenAt = new Date().toISOString();
	}
	await writeJson(USERS_FILE, users);
	return res.json({ ok: true, user: users.users[key] });
});

app.get('/api/leaderboard', async (req, res) => {
	const users = await readJson(USERS_FILE, { users: {} });
	const list = Object.values(users.users).sort((a, b) => b.points - a.points).slice(0, 50);
	return res.json({ ok: true, leaderboard: list });
});

// Users management
app.get('/api/users', async (req, res) => {
	const users = await readJson(USERS_FILE, { users: {} });
	const urls = await readJson(URLS_FILE, []);
	// Build merged list including any names found in URL assignments
	const seen = new Map();
	for (const u of Object.values(users.users)) {
		seen.set(u.username.trim().toLowerCase(), { ...u });
	}
	for (const url of urls) {
		const names = normalizeAssignedList(url.assignedTo);
		for (const n of names) {
			if (!seen.has(n)) {
				// placeholder entry for assigned-only user
				seen.set(n, {
					username: n,
					points: 0,
					bugsReported: 0,
					createdAt: null,
					lastSeenAt: null
				});
			}
		}
	}
	const list = Array.from(seen.values()).sort((a, b) => {
		if (b.points !== a.points) return b.points - a.points;
		return a.username.localeCompare(b.username);
	});
	return res.json({ ok: true, users: list });
});

app.post('/api/users/:username/resetPoints', async (req, res) => {
	const { username } = req.params;
	if (!username) return res.status(400).json({ error: 'Username required' });
	const users = await readJson(USERS_FILE, { users: {} });
	const key = username.trim().toLowerCase();
	if (!users.users[key]) return res.status(404).json({ error: 'User not found' });
	users.users[key].points = 0;
	users.users[key].lastSeenAt = new Date().toISOString();
	await writeJson(USERS_FILE, users);
	return res.json({ ok: true, user: users.users[key] });
});

app.delete('/api/users/:username', async (req, res) => {
	const { username } = req.params;
	if (!username) return res.status(400).json({ error: 'Username required' });
	const users = await readJson(USERS_FILE, { users: {} });
	const key = username.trim().toLowerCase();
	if (!users.users[key]) return res.status(404).json({ error: 'User not found' });
	const removed = users.users[key];
	delete users.users[key];
	await writeJson(USERS_FILE, users);
	return res.json({ ok: true, removed });
});

app.post('/api/urls/import', async (req, res) => {
	const { urls } = req.body || {};
	if (!Array.isArray(urls) || urls.length === 0) {
		return res.status(400).json({ error: 'Body must include urls: [{ url, user? }]' });
	}
	const data = await readJson(URLS_FILE, []);
	const existing = new Set(data.map(u => u.url.trim()));
	let added = 0;
	for (const u of urls) {
		if (!u || !u.url) continue;
		const normalized = String(u.url).trim();
		if (!normalized) continue;
		if (existing.has(normalized)) continue;
		data.push({
			id: nanoid(),
			url: normalized,
			title: '',
			status: 'pending',
			assignedTo: (u.user && String(u.user).trim()) ? String(u.user).trim() : null,
			stats: { bugs: 0 },
			createdAt: new Date().toISOString(),
			updatedAt: new Date().toISOString(),
			lastAuditedAt: null,
			lastAuditedBy: null
		});
		existing.add(normalized);
		added++;
	}
	await writeJson(URLS_FILE, data);
	return res.json({ ok: true, added, total: data.length });
});

app.get('/api/urls', async (req, res) => {
	const data = await readJson(URLS_FILE, []);
	return res.json({ ok: true, urls: data });
});

app.get('/api/urls/random', async (req, res) => {
	const data = await readJson(URLS_FILE, []);
	if (data.length === 0) {
		return res.status(404).json({ error: 'No URLs available. Import CSV first.' });
	}
	const username = (req.query.username || '').toString().trim().toLowerCase();
	// Candidates:
	const notCompleted = data.filter(u => u.status !== 'completed');
	let pool;
	if (username) {
		const assignedToUser = notCompleted.filter(u => normalizeAssignedList(u.assignedTo).includes(username));
		const unassigned = notCompleted.filter(u => normalizeAssignedList(u.assignedTo).length === 0);
		const pendingAssigned = assignedToUser.filter(u => u.status === 'pending');
		const pendingUnassigned = unassigned.filter(u => u.status === 'pending');
		if (pendingAssigned.length > 0) {
			pool = pendingAssigned;
		} else if (assignedToUser.length > 0) {
			pool = assignedToUser;
		} else if (pendingUnassigned.length > 0) {
			pool = pendingUnassigned;
		} else if (unassigned.length > 0) {
			pool = unassigned;
		} else {
			// Do NOT fall back to other users' assignments
			return res.status(404).json({ error: 'No URLs available for this user.' });
		}
	} else {
		// No username: only unassigned
		const unassigned = notCompleted.filter(u => normalizeAssignedList(u.assignedTo).length === 0);
		const pendingUnassigned = unassigned.filter(u => u.status === 'pending');
		pool = pendingUnassigned.length > 0 ? pendingUnassigned : (unassigned.length > 0 ? unassigned : notCompleted);
	}
	if (pool.length === 0) {
		return res.status(404).json({ error: 'No URLs available for this user.' });
	}
	const choice = pool[Math.floor(Math.random() * pool.length)];
	return res.json({
		ok: true,
		url: {
			id: choice.id,
			url: choice.url,
			title: choice.title
		}
	});
});

// Delete a single URL
app.delete('/api/urls/:id', async (req, res) => {
	const { id } = req.params;
	const urls = await readJson(URLS_FILE, []);
	const idx = urls.findIndex(u => u.id === id);
	if (idx === -1) return res.status(404).json({ error: 'URL not found' });
	const [removed] = urls.splice(idx, 1);
	await writeJson(URLS_FILE, urls);
	return res.json({ ok: true, removed });
});

// Delete all URLs
app.post('/api/urls/deleteAll', async (req, res) => {
	await writeJson(URLS_FILE, []);
	return res.json({ ok: true, total: 0 });
});

// Mark URL as started (in_progress)
app.post('/api/urls/:id/start', async (req, res) => {
	const { id } = req.params;
	const { username } = req.body || {};
	const urls = await readJson(URLS_FILE, []);
	const idx = urls.findIndex(u => u.id === id);
	if (idx === -1) return res.status(404).json({ error: 'URL not found' });
	urls[idx].status = 'in_progress';
	// Only set assignment if currently unassigned
	if (normalizeAssignedList(urls[idx].assignedTo).length === 0) {
		urls[idx].assignedTo = (username || '').trim() || null;
	}
	urls[idx].updatedAt = new Date().toISOString();
	await writeJson(URLS_FILE, urls);
	return res.json({ ok: true, url: urls[idx] });
});

// Mark URL as audited (completed)
app.post('/api/urls/:id/audit', async (req, res) => {
	const { id } = req.params;
	const { username } = req.body || {};
	const urls = await readJson(URLS_FILE, []);
	const idx = urls.findIndex(u => u.id === id);
	if (idx === -1) return res.status(404).json({ error: 'URL not found' });
	urls[idx].status = 'completed';
	urls[idx].lastAuditedAt = new Date().toISOString();
	urls[idx].lastAuditedBy = (username || '').trim() || urls[idx].lastAuditedBy || null;
	urls[idx].assignedTo = null;
	urls[idx].updatedAt = new Date().toISOString();
	await writeJson(URLS_FILE, urls);
	return res.json({ ok: true, url: urls[idx] });
});

// Reset a single URL to pending (keeps assignedTo as-is)
app.post('/api/urls/:id/reset', async (req, res) => {
	const { id } = req.params;
	const urls = await readJson(URLS_FILE, []);
	const idx = urls.findIndex(u => u.id === id);
	if (idx === -1) return res.status(404).json({ error: 'URL not found' });
	urls[idx].status = 'pending';
	// Keep assignedTo as-is; preserve lastAuditedAt/By for history
	urls[idx].updatedAt = new Date().toISOString();
	await writeJson(URLS_FILE, urls);
	return res.json({ ok: true, url: urls[idx] });
});

// Reset all URLs to pending (keeps assignedTo; preserves audit history)
app.post('/api/urls/resetAll', async (req, res) => {
	const urls = await readJson(URLS_FILE, []);
	let changed = 0;
	for (const u of urls) {
		if (u.status !== 'pending') {
			u.status = 'pending';
			u.updatedAt = new Date().toISOString();
			changed++;
		}
	}
	await writeJson(URLS_FILE, urls);
	return res.json({ ok: true, reset: changed, total: urls.length });
});

// List bugs (JSON or CSV)
app.get('/api/bugs', async (req, res) => {
	const bugs = await readJson(BUGS_FILE, []);
	const format = (req.query.format || '').toString().toLowerCase();
	const statusFilter = (req.query.status || '').toString().toLowerCase();
	const filtered = bugs.filter(b => {
		const s = (b.status || 'open').toLowerCase();
		return statusFilter ? s === statusFilter : true;
	});
	if (format === 'csv') {
		const header = ['createdAt', 'url', 'urlId', 'username', 'category', 'severity', 'pointsAwarded', 'status', 'completedAt', 'description'];
		const lines = [header.join(',')];
		for (const b of bugs) {
			const row = [
				b.createdAt || '',
				(b.url || '').replaceAll(',', ' '),
				b.urlId || '',
				(b.username || '').replaceAll(',', ' '),
				b.category || '',
				b.severity || '',
				String(b.pointsAwarded ?? ''),
				(b.status || 'open'),
				b.completedAt || '',
				(b.description || '').replaceAll('\n', ' ').replaceAll(',', ' ')
			];
			lines.push(row.join(','));
		}
		const csv = lines.join('\n');
		res.setHeader('Content-Type', 'text/csv; charset=utf-8');
		return res.send(csv);
	}
	return res.json({ ok: true, bugs: statusFilter ? filtered : bugs });
});

app.post('/api/bugs', async (req, res) => {
	const { urlId, url, username, category, description, severity } = req.body || {};
	if (!url || !username || !category || !description) {
		return res.status(400).json({ error: 'Missing required fields: url, username, category, description' });
	}
	const bugs = await readJson(BUGS_FILE, []);
	const users = await readJson(USERS_FILE, { users: {} });
	const urls = await readJson(URLS_FILE, []);

	const points = computePointsForSeverity(severity);
	const bug = {
		id: nanoid(),
		urlId: urlId || null,
		url,
		username,
		category,
		description,
		severity: severity || 'medium',
		pointsAwarded: points,
		createdAt: new Date().toISOString(),
		status: 'open',
		completedAt: null
	};
	bugs.push(bug);

	// Update URL stats
	if (urlId) {
		const idx = urls.findIndex(u => u.id === urlId);
		if (idx >= 0) {
			urls[idx].stats = urls[idx].stats || { bugs: 0 };
			urls[idx].stats.bugs += 1;
			urls[idx].updatedAt = new Date().toISOString();
			if (urls[idx].status === 'pending') {
				urls[idx].status = 'in_progress';
			}
			urls[idx].lastAuditedAt = new Date().toISOString();
			urls[idx].lastAuditedBy = username;
		}
	}

	// Update user points
	const key = username.trim().toLowerCase();
	if (!users.users[key]) {
		users.users[key] = {
			username: username.trim(),
			points: 0,
			bugsReported: 0,
			createdAt: new Date().toISOString(),
			lastSeenAt: new Date().toISOString()
		};
	}
	users.users[key].points += points;
	users.users[key].bugsReported += 1;
	users.users[key].lastSeenAt = new Date().toISOString();

	await writeJson(BUGS_FILE, bugs);
	await writeJson(USERS_FILE, users);
	await writeJson(URLS_FILE, urls);

	return res.json({ ok: true, bug });
});

// Complete a bug
app.post('/api/bugs/:id/complete', async (req, res) => {
	const { id } = req.params;
	const bugs = await readJson(BUGS_FILE, []);
	const idx = bugs.findIndex(b => b.id === id);
	if (idx === -1) {
		return res.status(404).json({ error: 'Bug not found' });
	}
	bugs[idx].status = 'completed';
	bugs[idx].completedAt = new Date().toISOString();
	await writeJson(BUGS_FILE, bugs);
	return res.json({ ok: true, bug: bugs[idx] });
});

// Admin page route
app.get('/admin', (req, res) => {
	res.sendFile(path.join(PUBLIC_DIR, 'admin.html'));
});

// Fallback to index.html (SPA-like)
app.get('*', (req, res) => {
	res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

// Boot
ensureDataFiles().then(() => {
	app.listen(PORT, () => {
		console.log(`BugHunter server running on http://localhost:${PORT}`);
	});
});


