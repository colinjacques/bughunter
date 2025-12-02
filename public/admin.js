const csvInput = document.getElementById('csv-input');
const importBtn = document.getElementById('import-btn');
const importResult = document.getElementById('import-result');
const bugsTableBody = document.querySelector('#bugs-table tbody');
const urlsTableBody = document.querySelector('#urls-table tbody');
const usersTableBody = document.querySelector('#users-table tbody');

function parseCsv(text) {
	// Robust CSV parser for simple cases: supports quoted fields with commas and double-quote escaping
	function parseLine(line) {
		const out = [];
		let cur = '';
		let inQuotes = false;
		for (let i = 0; i < line.length; i++) {
			const ch = line[i];
			if (inQuotes) {
				if (ch === '"') {
					// Lookahead for escaped quote
					if (i + 1 < line.length && line[i + 1] === '"') {
						cur += '"';
						i++;
					} else {
						inQuotes = false;
					}
				} else {
					cur += ch;
				}
			} else {
				if (ch === '"') {
					inQuotes = true;
				} else if (ch === ',') {
					out.push(cur.trim());
					cur = '';
				} else {
					cur += ch;
				}
			}
		}
		out.push(cur.trim());
		return out;
	}
	const lines = text.split(/\r?\n/).filter(l => l.length > 0);
	if (lines.length === 0) return [];
	let header = parseLine(lines[0]).map(s => s.toLowerCase());
	let startIdx = 0;
	let hasHeader = false;
	if (header.includes('user') || header.includes('users') || (header.includes('url') && header.length === 1)) {
		// if the first row clearly looks like a header with user(s) & url
		if (header.includes('url')) {
			hasHeader = true;
			startIdx = 1;
		}
	}
	const rows = [];
	for (let i = startIdx; i < lines.length; i++) {
		const fields = parseLine(lines[i]);
		let user = '';
		let url = '';
		if (hasHeader) {
			const colUserIdx = header.indexOf('users') !== -1 ? header.indexOf('users') : header.indexOf('user');
			const colUrlIdx = header.indexOf('url');
			user = colUserIdx >= 0 ? (fields[colUserIdx] || '').trim() : '';
			url = colUrlIdx >= 0 ? (fields[colUrlIdx] || '').trim() : '';
		} else {
			// positional: support 1 col => url, 2 cols => user,url
			if (fields.length === 1) {
				url = (fields[0] || '').trim();
			} else {
				user = (fields[0] || '').trim();
				url = (fields[1] || '').trim();
			}
		}
		if (!url) continue;
		rows.push({ user, url });
	}
	return rows;
}

async function handleImportCsv() {
	const file = csvInput.files?.[0];
	if (!file) {
		alert('Select a CSV file first.');
		return;
	}
	importResult.textContent = 'Parsing...';
	const text = await file.text();
	const rows = parseCsv(text);
	if (rows.length === 0) {
		importResult.textContent = 'No rows found.';
		return;
	}
	importResult.textContent = 'Uploading...';
	const res = await fetch('/api/urls/import', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ urls: rows })
	});
	const data = await res.json();
	if (data.ok) {
		importResult.textContent = `Imported ${data.added} new URLs. Total ${data.total}.`;
		loadUrls();
	} else {
		importResult.textContent = data.error || 'Import failed.';
	}
}

function formatDate(iso) {
	if (!iso) return '-';
	try {
		const d = new Date(iso);
		return d.toLocaleString();
	} catch {
		return iso;
	}
}

async function loadBugs() {
	const res = await fetch('/api/bugs?status=open');
	const data = await res.json();
	if (!data.ok) return;
	bugsTableBody.innerHTML = '';
	data.bugs.slice().reverse().forEach(b => {
		const tr = document.createElement('tr');
		tr.innerHTML = `
			<td style="padding:8px; border-bottom: 1px solid var(--border);">${formatDate(b.createdAt)}</td>
			<td style="padding:8px; border-bottom: 1px solid var(--border);"><a href="${b.url}" target="_blank" rel="noopener">${b.url}</a></td>
			<td style="padding:8px; border-bottom: 1px solid var(--border);">${b.username}</td>
			<td style="padding:8px; border-bottom: 1px solid var(--border);">${b.category}</td>
			<td style="padding:8px; border-bottom: 1px solid var(--border);">${b.severity}</td>
			<td style="padding:8px; border-bottom: 1px solid var(--border);">${b.pointsAwarded}</td>
			<td style="padding:8px; border-bottom: 1px solid var(--border); white-space: pre-wrap;">${b.description}</td>
			<td style="padding:8px; border-bottom: 1px solid var(--border);">
				<button data-id="${b.id}" class="primary">Squish</button>
			</td>
		`;
		bugsTableBody.appendChild(tr);
	});
	// Wire up squish buttons
	document.querySelectorAll('button.primary[data-id]').forEach(btn => {
		btn.addEventListener('click', async () => {
			const id = btn.getAttribute('data-id');
			btn.disabled = true;
			btn.textContent = 'Squishing...';
			try {
				const res = await fetch(`/api/bugs/${id}/complete`, { method: 'POST' });
				await res.json();
			} catch (e) {}
			await loadBugs();
		});
	});
}

async function loadUrls() {
	const res = await fetch('/api/urls');
	const data = await res.json();
	if (!data.ok) return;
	urlsTableBody.innerHTML = '';
	data.urls.forEach(u => {
		const tr = document.createElement('tr');
		tr.innerHTML = `
			<td style="padding:8px; border-bottom: 1px solid var(--border);"><a href="${u.url}" target="_blank" rel="noopener">${u.url}</a></td>
			<td style="padding:8px; border-bottom: 1px solid var(--border);">${(u.assignedTo || '').toString() || '-'}</td>
			<td style="padding:8px; border-bottom: 1px solid var(--border);">${u.status}</td>
			<td style="padding:8px; border-bottom: 1px solid var(--border);">${u.stats?.bugs ?? 0}</td>
			<td style="padding:8px; border-bottom: 1px solid var(--border);">${formatDate(u.lastAuditedAt)}</td>
			<td style="padding:8px; border-bottom: 1px solid var(--border);">${u.lastAuditedBy || '-'}</td>
			<td style="padding:8px; border-bottom: 1px solid var(--border);">${formatDate(u.updatedAt)}</td>
			<td style="padding:8px; border-bottom: 1px solid var(--border);">
				<button data-reset="${u.id}">Reset</button>
				<button data-delete="${u.id}" style="margin-left:6px; color: var(--danger); border-color: var(--danger);">Delete</button>
			</td>
		`;
		urlsTableBody.appendChild(tr);
	});
	document.querySelectorAll('button[data-reset]').forEach(btn => {
		btn.addEventListener('click', async () => {
			const id = btn.getAttribute('data-reset');
			btn.disabled = true;
			btn.textContent = 'Resetting...';
			try {
				await fetch(`/api/urls/${id}/reset`, { method: 'POST' });
			} catch (e) {}
			await loadUrls();
		});
	});
	document.querySelectorAll('button[data-delete]').forEach(btn => {
		btn.addEventListener('click', async () => {
			const id = btn.getAttribute('data-delete');
			const yes = confirm('Delete this URL? This cannot be undone.');
			if (!yes) return;
			btn.disabled = true;
			btn.textContent = 'Deleting...';
			try {
				await fetch(`/api/urls/${id}`, { method: 'DELETE' });
			} catch (e) {}
			await loadUrls();
		});
	});
}

function renderUsers(users) {
	usersTableBody.innerHTML = '';
	users.forEach(u => {
		const tr = document.createElement('tr');
		tr.innerHTML = `
			<td style="padding:8px; border-bottom: 1px solid var(--border);">${u.username}</td>
			<td style="padding:8px; border-bottom: 1px solid var(--border);">${u.points}</td>
			<td style="padding:8px; border-bottom: 1px solid var(--border);">${u.bugsReported}</td>
			<td style="padding:8px; border-bottom: 1px solid var(--border);">${formatDate(u.lastSeenAt)}</td>
			<td style="padding:8px; border-bottom: 1px solid var(--border);">
				<button data-user-reset="${u.username}">Reset Points</button>
				<button data-user-del="${u.username}" style="margin-left:6px; color: var(--danger); border-color: var(--danger);">Delete</button>
			</td>
		`;
		usersTableBody.appendChild(tr);
	});
	document.querySelectorAll('button[data-user-reset]').forEach(btn => {
		btn.addEventListener('click', async () => {
			const username = btn.getAttribute('data-user-reset');
			btn.disabled = true;
			btn.textContent = 'Resetting...';
			try {
				await fetch(`/api/users/${encodeURIComponent(username)}/resetPoints`, { method: 'POST' });
			} catch (e) {}
			await loadUsers();
		});
	});
	document.querySelectorAll('button[data-user-del]').forEach(btn => {
		btn.addEventListener('click', async () => {
			const username = btn.getAttribute('data-user-del');
			const yes = confirm(`Delete user "${username}"? This cannot be undone.`);
			if (!yes) return;
			btn.disabled = true;
			btn.textContent = 'Deleting...';
			try {
				await fetch(`/api/users/${encodeURIComponent(username)}`, { method: 'DELETE' });
			} catch (e) {}
			await loadUsers();
		});
	});
}

async function loadUsers() {
	try {
		const res = await fetch('/api/users');
		const data = await res.json();
		if (data.ok) renderUsers(data.users);
	} catch (e) {}
}

importBtn.addEventListener('click', handleImportCsv);
document.getElementById('reset-all-btn').addEventListener('click', async () => {
	const yes = confirm('Reset ALL URLs to pending?');
	if (!yes) return;
	try {
		await fetch('/api/urls/resetAll', { method: 'POST' });
	} catch (e) {}
	await loadUrls();
});
document.getElementById('delete-all-btn').addEventListener('click', async () => {
	const yes = confirm('Delete ALL URLs? This cannot be undone.');
	if (!yes) return;
	try {
		await fetch('/api/urls/deleteAll', { method: 'POST' });
	} catch (e) {}
	await loadUrls();
});
loadBugs();
loadUrls();
loadUsers();
setInterval(loadBugs, 10000);
setInterval(loadUrls, 20000);
setInterval(loadUsers, 15000);


