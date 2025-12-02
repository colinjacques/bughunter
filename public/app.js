// State
let currentUser = null;
let currentUrl = null;

// Elements
const usernameModal = document.getElementById('username-modal');
const usernameInput = document.getElementById('username-input');
const saveUsernameBtn = document.getElementById('save-username-btn');
const currentUserEl = document.getElementById('current-user');
const changeUserBtn = document.getElementById('change-user-btn');

const leaderboardList = document.getElementById('leaderboard');

const getUrlBtn = document.getElementById('get-url-btn');
const currentUrlBox = document.getElementById('current-url-box');
const currentUrlTitle = document.getElementById('current-url-title');
const currentUrlLink = document.getElementById('current-url-link');
const bugFormEl = document.querySelector('.bug-form');
const bugFormLink = document.getElementById('bug-form-link');
const allCleanBtn = document.getElementById('all-clean-btn');
const customUrlBtn = document.getElementById('custom-url-btn');

const adminToggle = document.getElementById('admin-toggle');
// Removed CSV importer from home; managed at /admin

const bugCategory = document.getElementById('bug-category');
const bugSeverity = document.getElementById('bug-severity');
const bugDescription = document.getElementById('bug-description');
const submitBugBtn = document.getElementById('submit-bug-btn');
const submitResult = document.getElementById('submit-result');

const bookmarkletLink = document.getElementById('bookmarklet');
const confettiCanvas = document.getElementById('confetti');
const confettiCtx = confettiCanvas.getContext('2d');

// Init
function init() {
	resizeCanvas();
	window.addEventListener('resize', resizeCanvas);

	const savedUser = localStorage.getItem('bughunter:user');
	if (savedUser) {
		try {
			currentUser = JSON.parse(savedUser);
		} catch (e) {}
	}
	if (!currentUser) {
		showUsernameModal();
	} else {
		updateUserbox();
	}
	setupBookmarklet();
	refreshLeaderboard();
	setInterval(refreshLeaderboard, 10000);
}

function showUsernameModal() {
	usernameModal.classList.remove('hidden');
	usernameInput.focus();
}
function hideUsernameModal() {
	usernameModal.classList.add('hidden');
}
function updateUserbox() {
	currentUserEl.textContent = currentUser?.username || '';
}

async function login(username) {
	const trimmed = (username || '').trim();
	if (trimmed.length < 2) {
		alert('Username must be at least 2 characters.');
		return;
	}
	const res = await fetch('/api/users/login', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ username: trimmed })
	});
	const data = await res.json();
	if (!data.ok) {
		alert(data.error || 'Failed to login.');
		return;
	}
	currentUser = data.user;
	localStorage.setItem('bughunter:user', JSON.stringify(currentUser));
	updateUserbox();
	hideUsernameModal();
}

// Leaderboard
async function refreshLeaderboard() {
	try {
		const res = await fetch('/api/leaderboard');
		const data = await res.json();
		if (data.ok) {
			renderLeaderboard(data.leaderboard);
		}
	} catch (e) {
		// ignore
	}
}
function renderLeaderboard(list) {
	leaderboardList.innerHTML = '';
	list.forEach((u, idx) => {
		const li = document.createElement('li');
		li.innerHTML = `<strong>${u.username}</strong> — ${u.points} pts`;
		leaderboardList.appendChild(li);
	});
}

// Get URL
async function handleGetUrl() {
	try {
		// If currently auditing a URL, mark it completed before fetching next
		if (currentUrl && currentUser && currentUrl.id) {
			try {
				await fetch(`/api/urls/${currentUrl.id}/audit`, {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ username: currentUser.username })
				});
			} catch (e) {
				// ignore
			}
		}
		const usernameQuery = currentUser ? `?username=${encodeURIComponent(currentUser.username)}` : '';
		const res = await fetch('/api/urls/random' + usernameQuery);
		const data = await res.json();
		if (!data.ok) {
			alert(data.error || 'No URLs available yet.');
			return;
		}
		currentUrl = data.url;
		// Mark new URL as in_progress (assignment)
		if (currentUser && currentUrl?.id) {
			try {
				await fetch(`/api/urls/${currentUrl.id}/start`, {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ username: currentUser.username })
				});
			} catch (e) {
				// ignore
			}
		}
		currentUrlTitle.textContent = currentUrl.title ? `${currentUrl.title} — ` : '';
		currentUrlLink.href = currentUrl.url;
		currentUrlLink.textContent = currentUrl.url;
		currentUrlBox.classList.remove('hidden');
		// Show bug form with context
		if (bugFormLink) {
			bugFormLink.href = currentUrl.url;
			bugFormLink.textContent = currentUrl.url;
		}
		if (bugFormEl) bugFormEl.classList.remove('hidden');
		allCleanBtn.classList.remove('hidden');
		getUrlBtn.classList.remove('shake');
		window.open(currentUrl.url, '_blank', 'noopener');
	} catch (e) {
		alert('Failed to fetch URL.');
	}
}

// Custom URL bug submission flow
function normalizeUrl(input) {
	let u = (input || '').trim();
	if (!u) return '';
	if (!/^https?:\/\//i.test(u)) {
		u = 'https://' + u;
	}
	return u;
}
async function handleCustomUrl() {
	const input = prompt('Enter the page URL to report a bug from:');
	const url = normalizeUrl(input);
	if (!url) return;
	// Do not audit or start anything; this is a free-form page
	currentUrl = { id: null, url, title: '' };
	if (bugFormLink) {
		bugFormLink.href = url;
		bugFormLink.textContent = url;
	}
	currentUrlTitle.textContent = '';
	currentUrlLink.href = url;
	currentUrlLink.textContent = url;
	currentUrlBox.classList.remove('hidden');
	if (bugFormEl) bugFormEl.classList.remove('hidden');
	allCleanBtn.classList.add('hidden');
	getUrlBtn.classList.remove('shake');
	window.open(url, '_blank', 'noopener');
}
// Bookmarklet
function setupBookmarklet() {
	const code = `(function(){try{var STYLE_ID='bughunter-highlights';var FLAG='bughunterLinksOn';function apply(){if(document.getElementById(STYLE_ID))return;var s=document.createElement('style');s.id=STYLE_ID;s.textContent='a{outline:2px solid #00e676!important;outline-offset:2px!important;background-color:rgba(0,230,118,0.12)!important;}';document.head.appendChild(s);}function remove(){var el=document.getElementById(STYLE_ID);if(el)el.remove();}if(document.getElementById(STYLE_ID)){remove();try{sessionStorage.removeItem(FLAG);}catch(e){}alert('BugHunter: Link highlights OFF');}else{apply();try{sessionStorage.setItem(FLAG,'1');}catch(e){}window.addEventListener('pageshow',function(){try{if(sessionStorage.getItem(FLAG)==='1')apply();}catch(e){}},{once:true});alert('BugHunter: Link highlights ON');}}catch(e){alert('BugHunter failed: '+e.message);}})();`;
	const href = 'javascript:' + encodeURIComponent(code);
	bookmarkletLink.setAttribute('href', href);
}

// Bug submission
async function handleSubmitBug() {
	if (!currentUser) {
		alert('Set a username first.');
		return;
	}
	if (!currentUrl) {
		alert('Get a URL first.');
		return;
	}
	const payload = {
		urlId: currentUrl.id,
		url: currentUrl.url,
		username: currentUser.username,
		category: bugCategory.value,
		severity: bugSeverity.value,
		description: bugDescription.value.trim()
	};
	if (!payload.description) {
		alert('Please include a brief description.');
		return;
	}
	submitResult.textContent = 'Submitting...';
	const res = await fetch('/api/bugs', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(payload)
	});
	const data = await res.json();
	if (data.ok) {
		submitResult.textContent = `Submitted. +${data.bug.pointsAwarded} pts`;
		bugDescription.value = '';
		celebrate();
		refreshLeaderboard();
	} else {
		submitResult.textContent = data.error || 'Failed to submit bug.';
	}
}

// Confetti celebration
let confettiParticles = [];
function resizeCanvas() {
	confettiCanvas.width = window.innerWidth;
	confettiCanvas.height = window.innerHeight;
}
function celebrate() {
	confettiParticles = [];
	for (let i = 0; i < 120; i++) {
		confettiParticles.push({
			x: Math.random() * confettiCanvas.width,
			y: -10,
			size: 2 + Math.random() * 4,
			speedY: 2 + Math.random() * 3,
			speedX: -2 + Math.random() * 4,
			color: `hsl(${Math.floor(Math.random() * 360)}, 80%, 60%)`,
			rotation: Math.random() * Math.PI
		});
	}
	if (!animationFrame) animateConfetti();
}
let animationFrame = null;
function animateConfetti() {
	animationFrame = requestAnimationFrame(animateConfetti);
	confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
	confettiParticles.forEach(p => {
		p.x += p.speedX;
		p.y += p.speedY;
		p.rotation += 0.05;
		confettiCtx.save();
		confettiCtx.translate(p.x, p.y);
		confettiCtx.rotate(p.rotation);
		confettiCtx.fillStyle = p.color;
		confettiCtx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 2);
		confettiCtx.restore();
	});
	confettiParticles = confettiParticles.filter(p => p.y < confettiCanvas.height + 20);
	if (confettiParticles.length === 0) {
		cancelAnimationFrame(animationFrame);
		animationFrame = null;
	}
}

// Events
saveUsernameBtn.addEventListener('click', () => login(usernameInput.value));
usernameInput.addEventListener('keydown', (e) => {
	if (e.key === 'Enter') login(usernameInput.value);
});
changeUserBtn.addEventListener('click', () => {
	showUsernameModal();
});

getUrlBtn.addEventListener('click', handleGetUrl);
customUrlBtn.addEventListener('click', handleCustomUrl);

submitBugBtn.addEventListener('click', handleSubmitBug);
allCleanBtn.addEventListener('click', async () => {
	if (!currentUrl || !currentUser) return;
	allCleanBtn.disabled = true;
	try {
		await fetch(`/api/urls/${currentUrl.id}/audit`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ username: currentUser.username })
		});
		celebrate();
		// Encourage next URL
		getUrlBtn.classList.add('shake');
		// Clear current
		currentUrl = null;
		currentUrlBox.classList.add('hidden');
		if (bugFormEl) bugFormEl.classList.add('hidden');
		allCleanBtn.classList.add('hidden');
	} catch (e) {
		// ignore
	} finally {
		allCleanBtn.disabled = false;
	}
});

// Bootstrap
init();

// Mark current URL as completed when the tab is closing or hidden (best-effort)
function sendAuditBeacon() {
	if (!currentUrl || !currentUser || !currentUrl.id) return;
	try {
		const blob = new Blob([JSON.stringify({ username: currentUser.username })], { type: 'application/json' });
		navigator.sendBeacon(`/api/urls/${currentUrl.id}/audit`, blob);
	} catch (e) { /* ignore */ }
}
window.addEventListener('beforeunload', sendAuditBeacon);
// Removed visibilitychange auto-audit to avoid prematurely completing when opening new tabs


