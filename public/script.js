const API_URL = '/api';

// DOM Elements
const themeToggle = document.getElementById('theme-toggle');
const registerForm = document.getElementById('register-form');
const loginForm = document.getElementById('login-form');
const logoutBtn = document.getElementById('logout-btn');

const walletUsername = document.getElementById('wallet-username');
const checkBalanceBtn = document.getElementById('check-balance-btn');
const balanceDisplay = document.getElementById('balance-display');
const balanceAmount = document.getElementById('balance-amount');
const toastEl = document.getElementById('toast');

const chatInput = document.getElementById('chat-input');
const sendChatBtn = document.getElementById('send-chat-btn');
const chatMessages = document.getElementById('chat-messages');

// Dark/Light Theme Logic
let currentTheme = localStorage.getItem('theme') || 'dark';
document.documentElement.setAttribute('data-theme', currentTheme);

if (themeToggle) {
    themeToggle.addEventListener('click', () => {
        currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', currentTheme);
        localStorage.setItem('theme', currentTheme);
    });
}

// Global Auth Check & Routing
document.addEventListener('DOMContentLoaded', () => {
    // We use a cleaner check. If they are on a public route, but we know they logged in successfully
    // (via localStorage flag we set during login), we just push them to dashboard.
    // Cookies are httponly, so document.cookie.includes('token=') relies on old behavior. 
    // In our new app.py, the cookie is set but it's HttpOnly, so JS CANNOT read it directly.
    const isLoggedIn = localStorage.getItem('kodUser') !== null;
    const path = window.location.pathname;

    if (isLoggedIn && (path === '/' || path === '/login' || path === '/register')) {
        window.location.replace('/dashboard');
    } else if (!isLoggedIn && (path === '/dashboard' || path === '/chat')) {
        window.location.replace('/login');
    }

    if (isLoggedIn && walletUsername) {
        walletUsername.textContent = localStorage.getItem('kodUser') || 'KodUser';
    }

    // Cursor Glow Effect
    const glowEl = document.createElement('div');
    glowEl.className = 'cursor-glow';
    document.body.appendChild(glowEl);

    document.addEventListener('mousemove', (e) => {
        requestAnimationFrame(() => {
            glowEl.style.left = `${e.clientX}px`;
            glowEl.style.top = `${e.clientY}px`;
        });
    });
});

function showToast(message, type = 'success') {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.className = `toast ${type} show`;
    setTimeout(() => toastEl.classList.remove('show'), 3000);
}

function firePartyPopper() {
    const duration = 3000;
    const end = Date.now() + duration;

    (function frame() {
        if (typeof confetti !== 'undefined') {
            confetti({ particleCount: 5, angle: 60, spread: 55, origin: { x: 0 }, colors: ['#6366f1', '#a855f7'] });
            confetti({ particleCount: 5, angle: 120, spread: 55, origin: { x: 1 }, colors: ['#6366f1', '#a855f7'] });
        }
        if (Date.now() < end) requestAnimationFrame(frame);
    }());
}

// Auth API endpoints
if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const uid = document.getElementById('reg-uid').value;
        const username = document.getElementById('reg-username').value;
        const password = document.getElementById('reg-password').value;
        const email = document.getElementById('reg-email').value;
        const phone = document.getElementById('reg-phone').value;
        const role = document.getElementById('reg-role').value;

        try {
            const response = await fetch(`${API_URL}/auth/register`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ uid: uid || null, username, password, email, phone, role })
            });
            const data = await response.json();
            if (data.success) { showToast('Registration successful! Please log in.', 'success'); setTimeout(() => window.location.href = '/login', 1500); }
            else { showToast(data.message || 'Registration failed.', 'error'); }
        } catch (e) { showToast('Network error.', 'error'); }
    });
}

if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('login-username').value;
        const password = document.getElementById('login-password').value;

        try {
            const response = await fetch(`${API_URL}/auth/login`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });
            const data = await response.json();

            if (data.success) {
                localStorage.setItem('kodUser', username);
                // Ensure cookie is set before redirecting
                setTimeout(() => window.location.replace('/dashboard'), 100);
            } else { showToast(data.message || 'Login failed.', 'error'); }
        } catch (e) { showToast('Network error.', 'error'); }
    });
}

if (checkBalanceBtn) {
    checkBalanceBtn.addEventListener('click', async () => {
        try {
            const response = await fetch(`${API_URL}/user/balance`, { method: 'GET' });
            const data = await response.json();

            if (data.success) {
                const targetBalance = parseFloat(data.balance);
                animateBalance(targetBalance);

                balanceDisplay.classList.remove('hidden');
                checkBalanceBtn.style.display = 'none';

                showToast(`Balance verified`, 'success');
                firePartyPopper();
            } else {
                if (response.status === 401) {
                    showToast('Session expired.', 'error');
                    setTimeout(() => window.location.href = '/login', 1500);
                } else { showToast(data.message, 'error'); }
            }
        } catch (error) { showToast('Network error.', 'error'); }
    });
}

if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
        await fetch(`${API_URL}/auth/logout`, { method: 'POST' });
        localStorage.removeItem('kodUser');
        window.location.href = '/login';
    });
}

function animateBalance(target) {
    if (!balanceAmount) return;
    let start = 0; const duration = 1500; const startTime = performance.now();
    function update(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const easeProgress = 1 - Math.pow(1 - progress, 4);
        const currentVal = start + (target - start) * easeProgress;

        balanceAmount.textContent = currentVal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        if (progress < 1) requestAnimationFrame(update);
    }
    requestAnimationFrame(update);
}

// AI Advisor Chat logic
if (sendChatBtn && chatInput && chatMessages) {
    async function sendChatMessage() {
        const message = chatInput.value.trim();
        if (!message) return;

        appendMessage(message, 'user-msg');
        chatInput.value = '';

        const loaderId = appendMessage("Thinking...", 'bot-msg');

        try {
            const response = await fetch(`${API_URL}/chat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message: message })
            });

            const data = await response.json();
            const loaderEl = document.getElementById(loaderId);

            if (!loaderEl) return;

            if (data.success) {
                if (typeof marked !== 'undefined') {
                    loaderEl.innerHTML = marked.parse(data.reply);
                } else {
                    loaderEl.textContent = data.reply;
                }
            } else {
                loaderEl.textContent = "Error: " + data.message;
                loaderEl.style.color = 'var(--error)';
            }
        } catch (e) {
            document.getElementById(loaderId).textContent = "Network error connecting to AI Server.";
        }
    }

    function appendMessage(text, className) {
        const id = 'msg-' + crypto.randomUUID();
        const div = document.createElement('div');
        div.className = `message ${className}`;
        div.id = id;
        div.textContent = text;
        chatMessages.appendChild(div);
        chatMessages.scrollTop = chatMessages.scrollHeight;
        return id;
    }

    sendChatBtn.addEventListener('click', sendChatMessage);
    chatInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') sendChatMessage();
    });
}
