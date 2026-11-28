// Auth & Pro Modals
let authMode = 'signin';

if (appState.plan === 'pro') {
  appState.plan = 'free';
  saveState();
}

function setAuthMode(mode) {
  authMode = mode;
  document.querySelectorAll('.auth-tab').forEach((tab) => {
    tab.classList.toggle('active', tab.dataset.authMode === mode);
  });
  document.getElementById('authModalTitle').textContent =
    mode === 'signup' ? 'Create Faculty Account' : 'Faculty Sign In';
  document.querySelector('#authForm button[type="submit"]').textContent =
    mode === 'signup' ? 'Create Account & Continue' : 'Sign In';
  document.getElementById('authNameInput').required = mode === 'signup';
  document.getElementById('authNameInput').closest('.field').classList.toggle('hidden', mode === 'signin');
  document.getElementById('authRoleInput').closest('.field').classList.toggle('hidden', mode === 'signin');
}

document.querySelectorAll('.auth-tab').forEach((tab) => {
  tab.addEventListener('click', () => setAuthMode(tab.dataset.authMode));
});

function updateAccountUI() {
  document.getElementById('accountName').textContent = appState.user.name;
  document.getElementById('accountRole').textContent = appState.user.role;
  document.getElementById('openAuthBtn').textContent = appState.user.signedIn ? 'Log Out' : 'Sign In';
  const navAuthBtn = document.getElementById('navAuthBtn');
  if (navAuthBtn) {
    navAuthBtn.textContent = appState.user.signedIn ? 'Log Out' : 'Sign In';
  }
}

function signOut() {
  appState.user.signedIn = false;
  sessionStorage.removeItem('examforge-session-active');
  updateAccountUI();
  saveState();
  window.dispatchEvent(new Event('examforge-auth-change'));
  showToast('Logged out of ExamForge AI.');
}

document.getElementById('openAuthBtn').addEventListener('click', () => {
  if (appState.user.signedIn) {
    signOut();
    return;
  }
  window.top.location.href = new URL(
    window.location.pathname.includes('/pages/') ? 'login.html' : 'pages/login.html',
    window.location.href
  ).href;
});

const navAuthBtn = document.getElementById('navAuthBtn');
if (navAuthBtn) {
  navAuthBtn.addEventListener('click', (event) => {
    if (appState.user.signedIn) {
      event.preventDefault();
      signOut();
    }
  });
}
document.getElementById('closeAuthModalBtn').addEventListener('click', () => document.getElementById('authModal').classList.add('hidden'));
document.getElementById('authForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const email = document.getElementById('authEmailInput').value.trim();
  const password = document.getElementById('authPasswordInput').value;
  if (password.length < 6) {
    showToast('Password must contain at least 6 characters.', 'error');
    return;
  }
  if (authMode === 'signup') {
    appState.user.name = document.getElementById('authNameInput').value.trim();
    appState.user.role = document.getElementById('authRoleInput').value;
  }
  appState.user.email = email;
  appState.user.signedIn = true;
  updateAccountUI();
  document.getElementById('authModal').classList.add('hidden');
  document.getElementById('authPasswordInput').value = '';
  saveState();
  window.dispatchEvent(new Event('examforge-auth-change'));
  showToast(authMode === 'signup' ? 'Account created successfully.' : 'Signed in successfully.');
});

const openPro = () => document.getElementById('proModal').classList.remove('hidden');
document.getElementById('openProBtn').addEventListener('click', openPro);
const heroProButton = document.getElementById('heroProBtn');
if (heroProButton) heroProButton.addEventListener('click', openPro);
document.getElementById('closeProModalBtn').addEventListener('click', () => document.getElementById('proModal').classList.add('hidden'));
const proDescription = document.querySelector('#proModal .muted-sm');
if (proDescription) {
  proDescription.textContent =
    'Pro is planned at PHP 99/month with GCash. This local demo is not connected to a merchant payment account, so no payment can be made and Pro cannot be activated.';
}
const activateProButton = document.getElementById('activateProBtn');
if (activateProButton) {
  activateProButton.textContent = 'Payments not configured';
  activateProButton.disabled = true;
}

