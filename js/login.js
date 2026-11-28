const STORAGE_KEY = 'examforge-ai-workspace-v1';
const ACCOUNTS_KEY = 'examforge-local-accounts-v1';
const SESSION_KEY = 'examforge-session-active';
const PASSWORD_HASH_ITERATIONS = 210000;
const returnToGenerate = new URLSearchParams(window.location.search).get('returnTo') === 'generate';
let mode = 'signin';

const signinTab = document.getElementById('signinTab');
const signupTab = document.getElementById('signupTab');
const loginForm = document.getElementById('loginForm');
const loginName = document.getElementById('loginName');
const loginRole = document.getElementById('loginRole');
const loginTitle = document.getElementById('loginTitle');
const loginSubtitle = document.getElementById('loginSubtitle');
const loginSubmit = document.getElementById('loginSubmit');
const loginMessage = document.getElementById('loginMessage');
const password = document.getElementById('loginPassword');
const passwordConfirm = document.getElementById('loginPasswordConfirm');
const strengthFill = document.getElementById('strengthFill');
const strengthLabel = document.getElementById('strengthLabel');

function setMode(nextMode) {
  mode = nextMode;
  const signingUp = mode === 'signup';
  signinTab.classList.toggle('active', !signingUp);
  signupTab.classList.toggle('active', signingUp);
  signinTab.setAttribute('aria-selected', String(!signingUp));
  signupTab.setAttribute('aria-selected', String(signingUp));
  loginTitle.textContent = signingUp ? 'Create your account' : 'Welcome back';
  loginSubtitle.textContent = signingUp
    ? 'Start building better assessments today.'
    : 'Sign in to continue to your exam workspace.';
  loginSubmit.innerHTML = signingUp
    ? 'Create Account <span aria-hidden="true">→</span>'
    : 'Sign In <span aria-hidden="true">→</span>';
  document.querySelectorAll('.signup-only').forEach((field) => {
    field.classList.toggle('hidden', !signingUp);
  });
  loginName.required = signingUp;
  passwordConfirm.required = signingUp;
  password.autocomplete = signingUp ? 'new-password' : 'current-password';
  passwordConfirm.autocomplete = 'new-password';
  loginMessage.textContent = '';
  if (!signingUp) passwordConfirm.value = '';
  updatePasswordStrength();
}

function updatePasswordStrength() {
  const value = password.value;
  const score = [
    value.length >= 6,
    value.length >= 10,
    /[A-Z]/.test(value) && /[a-z]/.test(value),
    /\d|[^A-Za-z0-9]/.test(value),
  ].filter(Boolean).length;
  const labels = ['Use at least 6 characters', 'Getting started', 'Fair strength', 'Good strength', 'Strong password'];
  const levels = ['', 'weak', 'fair', 'good', 'strong'];
  strengthFill.className = levels[score];
  strengthLabel.textContent = value ? labels[score] : labels[0];
}

function readAccounts() {
  let serialized;
  try {
    serialized = localStorage.getItem(ACCOUNTS_KEY);
  } catch {
    throw new Error('Browser storage is unavailable. Check your browser privacy settings and try again.');
  }
  if (serialized === null) return [];

  try {
    const accounts = JSON.parse(serialized);
    if (!Array.isArray(accounts) || accounts.some((account) =>
      !account || typeof account !== 'object' || typeof account.email !== 'string')) {
      throw new Error();
    }
    return accounts;
  } catch {
    throw new Error('Saved local account data could not be read. Clear the damaged account data and try again.');
  }
}

function readWorkspace() {
  let serialized;
  try {
    serialized = localStorage.getItem(STORAGE_KEY);
  } catch {
    throw new Error('Browser storage is unavailable. Check your browser privacy settings and try again.');
  }
  if (serialized === null) return {};

  try {
    const workspace = JSON.parse(serialized);
    if (!workspace || typeof workspace !== 'object' || Array.isArray(workspace)) throw new Error();
    return workspace;
  } catch {
    throw new Error('Your saved workspace data could not be read. Clear the damaged workspace data and try again.');
  }
}

function bytesToBase64(bytes) {
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return window.btoa(binary);
}

function base64ToBytes(value) {
  try {
    const binary = window.atob(value);
    return Uint8Array.from(binary, (character) => character.charCodeAt(0));
  } catch {
    throw new Error('Saved account credentials are damaged. Create a new local account.');
  }
}

async function hashPassword(value, salt) {
  if (!window.crypto?.subtle || !window.crypto.getRandomValues || !window.TextEncoder) {
    throw new Error('Secure password hashing is unavailable in this browser. Open the site using HTTPS or localhost.');
  }
  const key = await window.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(value),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const result = await window.crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PASSWORD_HASH_ITERATIONS },
    key,
    256,
  );
  return bytesToBase64(new Uint8Array(result));
}

function hashesMatch(left, right) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

function saveLogin(account, workspace, remember) {
  const previousUser = workspace.user && typeof workspace.user === 'object'
    ? workspace.user
    : {};
  workspace.user = {
    ...previousUser,
    name: account.name,
    role: account.role,
    email: account.email,
    signedIn: remember,
  };

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
    if (remember) {
      sessionStorage.removeItem(SESSION_KEY);
    } else {
      sessionStorage.setItem(SESSION_KEY, 'true');
    }
  } catch {
    throw new Error('Your local account is ready, but the browser could not save this session. Check storage settings and try again.');
  }
}

signinTab.addEventListener('click', () => setMode('signin'));
signupTab.addEventListener('click', () => setMode('signup'));
document.getElementById('promoSignup').addEventListener('click', () => {
  setMode('signup');
  loginName.focus();
});
document.getElementById('backBtn').addEventListener('click', () => {
  window.location.href = 'dashboard.html';
});
document.getElementById('passwordToggle').addEventListener('click', (event) => {
  const button = event.currentTarget;
  const isVisible = password.type === 'text';
  password.type = isVisible ? 'password' : 'text';
  button.textContent = isVisible ? 'Show' : 'Hide';
  button.setAttribute('aria-label', isVisible ? 'Show password' : 'Hide password');
  button.setAttribute('aria-pressed', String(!isVisible));
});
password.addEventListener('input', updatePasswordStrength);

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const email = document.getElementById('loginEmail').value.trim().toLowerCase();
  const passwordValue = password.value;
  const fullName = loginName.value.trim();

  loginMessage.textContent = '';
  if (passwordValue.length < 6) {
    loginMessage.textContent = 'Password must contain at least 6 characters.';
    password.focus();
    return;
  }
  if (mode === 'signup' && !fullName) {
    loginMessage.textContent = 'Enter your full name to create an account.';
    loginName.focus();
    return;
  }
  if (mode === 'signup' && passwordValue !== passwordConfirm.value) {
    loginMessage.textContent = 'Passwords do not match.';
    passwordConfirm.focus();
    return;
  }

  loginSubmit.disabled = true;
  let redirecting = false;
  try {
    const accounts = readAccounts();
    const workspace = readWorkspace();
    let account;

    if (mode === 'signup') {
      if (accounts.some((savedAccount) => savedAccount.email.toLowerCase() === email)) {
        loginMessage.textContent = 'A local account already uses this email. Sign in instead.';
        return;
      }

      const salt = window.crypto.getRandomValues(new Uint8Array(16));
      account = {
        email,
        name: fullName,
        role: loginRole.value,
        salt: bytesToBase64(salt),
        passwordHash: await hashPassword(passwordValue, salt),
      };
      accounts.push(account);
      try {
        localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
      } catch {
        throw new Error('Your browser could not save this local account. Check storage settings and try again.');
      }
    } else {
      account = accounts.find((savedAccount) => savedAccount.email.toLowerCase() === email);
      if (!account) {
        loginMessage.textContent = 'No local account was found for this email. Choose Create Account first.';
        return;
      }
      if (typeof account.salt !== 'string' || typeof account.passwordHash !== 'string') {
        throw new Error('Saved account credentials are damaged. Create a new local account.');
      }
      const submittedHash = await hashPassword(passwordValue, base64ToBytes(account.salt));
      if (!hashesMatch(submittedHash, account.passwordHash)) {
        loginMessage.textContent = 'Email or password is incorrect.';
        password.value = '';
        password.focus();
        return;
      }
    }

    saveLogin(account, workspace, document.getElementById('rememberLogin').checked);
    loginMessage.textContent = mode === 'signup'
      ? 'Your local profile is ready. Opening your workspace...'
      : 'Signed in. Opening your workspace...';
    redirecting = true;
    window.setTimeout(() => {
      window.location.href = returnToGenerate ? 'generate.html' : 'dashboard.html';
    }, 700);
  } catch (error) {
    loginMessage.textContent = error instanceof Error
      ? error.message
      : 'Could not complete sign-in. Please try again.';
  } finally {
    if (!redirecting) loginSubmit.disabled = false;
  }
});

setMode('signin');
