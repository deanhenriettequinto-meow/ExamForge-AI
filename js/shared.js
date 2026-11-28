const BLOOMS_COLORS = {
  Remember: '#64748B',
  Understand: '#0EA5E9',
  Apply: '#2563EB',
  Analyze: '#0D9488',
  Evaluate: '#D97706',
  Create: '#7C3AED',
};

const appState = {
  plan: 'free',
  user: { name: 'Faculty Educator', role: 'Lead Instructor', email: '', signedIn: false },
  staged: [],
  questions: [
    {
      id: 'q-1',
      type: 'Multiple Choice',
      stem: 'Which rotation restores balance when a node is inserted into the left subtree of a right child in an AVL tree?',
      options: ['Left-Right rotation', 'Right-Left rotation', 'Single Right rotation', 'Single Left rotation'],
      correctAnswer: 'Right-Left rotation',
      explanation: 'A right-heavy parent with a left-heavy right child requires a Right-Left double rotation.',
      difficulty: 'Medium',
      bloomsLevel: 'Apply',
      topic: 'Balanced Search Trees',
      points: 2,
      approved: true,
      validationNote: 'Clarity & distractor length balanced',
    },
    {
      id: 'q-2',
      type: 'True or False',
      stem: 'Dijkstra’s shortest-path algorithm guarantees optimal paths on graphs containing negative-weight edges.',
      options: ['True', 'False'],
      correctAnswer: 'False',
      explanation: 'Negative edges violate Dijkstra’s greedy relaxation invariant; Bellman-Ford is required.',
      difficulty: 'Easy',
      bloomsLevel: 'Understand',
      topic: 'Graph Shortest Paths',
      points: 1,
      approved: true,
      validationNote: 'Passed',
    },
    {
      id: 'q-3',
      type: 'Essay',
      stem: 'Evaluate the trade-offs between AVL trees and Red-Black trees for a write-heavy in-memory index.',
      options: [],
      correctAnswer: 'Red-Black trees bound rotations per insertion/deletion to O(1) amortized, outperforming strict AVL height rebalancing under heavy writes.',
      explanation: 'Compare height bounds (1.44 log n vs 2 log n) against rotation overhead.',
      difficulty: 'Hard',
      bloomsLevel: 'Evaluate',
      topic: 'Balanced Search Trees',
      points: 10,
      approved: false,
      validationNote: 'Rubric attached',
    },
  ],
  tosRows: [
    { topic: 'Balanced Search Trees', objective: 'Compare AVL & Red-Black rotations', hours: 4, rem: 1, und: 1, app: 2, ana: 1, eval: 1, cre: 0, pts: 2 },
    { topic: 'Graph Shortest Paths', objective: 'Apply Dijkstra & Bellman-Ford', hours: 3, rem: 0, und: 2, app: 2, ana: 1, eval: 0, cre: 0, pts: 2 },
  ],
  chatHistory: [],
  simOrder: null,
  paper: {
    schoolName: '',
    title: 'Midterm Examination',
    course: 'CS 301 · Data Structures & Algorithms',
    instructions: 'Read each question carefully. Choose or write the best answer for each item.',
    logo: '',
  },
};

const STORAGE_KEY = 'examforge-ai-workspace-v1';

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  })[char]);
}

function isSafeLogoDataURL(value) {
  return typeof value === 'string' &&
    /^data:image\/(?:png|jpeg|gif|webp);base64,[a-z0-9+/=]+$/i.test(value);
}

function showToast(message, type = 'success') {
  const region = document.getElementById('toastRegion');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  region.appendChild(toast);
  window.setTimeout(() => toast.remove(), 3500);
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      plan: appState.plan,
      user: appState.user,
      questions: appState.questions,
      tosRows: appState.tosRows,
      paper: appState.paper,
    }));
  } catch {
    showToast('Workspace could not be saved in this browser.', 'error');
  }
}

function restoreState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved) return;
    if (saved.plan) appState.plan = saved.plan;
    if (saved.user) appState.user = saved.user;
    if (sessionStorage.getItem('examforge-session-active') === 'true') {
      appState.user.signedIn = true;
    }
    if (Array.isArray(saved.questions)) appState.questions = saved.questions;
    if (Array.isArray(saved.tosRows)) appState.tosRows = saved.tosRows;
    if (saved.paper && typeof saved.paper === 'object') {
      appState.paper = { ...appState.paper, ...saved.paper };
    }
  } catch {
    localStorage.removeItem(STORAGE_KEY);
  }
}

restoreState();

// Navigation & Theme
document.querySelectorAll('[data-jump]').forEach((btn) => {
  btn.addEventListener('click', () => navigateToTab(btn.dataset.jump));
});
document.getElementById('quickNewBtn').addEventListener('click', () => navigateToTab('generate'));

function navigateToTab(tabId) {
  if (document.getElementById(`tab-${tabId}`)) {
    switchTab(tabId);
    return;
  }
  const route = document.querySelector(`.nav-btn[data-tab="${tabId}"]`);
  if (route) window.top.location.href = route.href;
}

function switchTab(tabId) {
  document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabId));
  document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${tabId}`));
  const activeNav = document.querySelector(`.nav-btn[data-tab="${tabId}"]`);
  document.getElementById('pageTitle').textContent = activeNav ? activeNav.childNodes[0].textContent.trim() : 'Dashboard';
  if (window.location.hash !== `#${tabId}`) {
    history.replaceState(null, '', `#${tabId}`);
  }
  document.getElementById('sidebar').classList.remove('mobile-open');
}

document.getElementById('themeToggleBtn').addEventListener('click', (e) => {
  const isDark = document.documentElement.classList.toggle('dark');
  e.target.textContent = isDark ? 'Light Mode' : 'Dark Mode';
  localStorage.setItem('examforge-theme', isDark ? 'dark' : 'light');
});

document.getElementById('menuToggleBtn').addEventListener('click', () => {
  document.getElementById('sidebar').classList.toggle('mobile-open');
});

if (localStorage.getItem('examforge-theme') === 'dark') {
  document.documentElement.classList.add('dark');
  document.getElementById('themeToggleBtn').textContent = 'Light Mode';
}

