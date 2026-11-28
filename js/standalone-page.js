function renderAll() {
  if (document.getElementById('tab-dashboard')) renderDashboard();
  if (document.getElementById('stagedList')) renderStaged();
  if (document.getElementById('bankList') && typeof renderBank === 'function') renderBank();
  if (document.getElementById('paperSettingsSummary') && typeof renderPaperSummary === 'function') renderPaperSummary();
  if (document.getElementById('tosTableBody') && typeof renderTOS === 'function') renderTOS();
  if (document.getElementById('simulatorBody') && typeof renderSimulator === 'function') renderSimulator();
  updateStandaloneNavigation();
  saveState();
}

function updateStandaloneNavigation() {
  const bankCount = document.getElementById('navBankCount');
  if (bankCount) bankCount.textContent = appState.questions.length;
}

if (document.getElementById('tab-dashboard')) renderDashboard();
if (document.getElementById('generateForm')) renderStaged();
if (document.getElementById('bankList') && typeof renderBank === 'function') renderBank();
if (document.getElementById('paperSettingsSummary') && typeof renderPaperSummary === 'function') renderPaperSummary();
if (document.getElementById('tosTableBody') && typeof renderTOS === 'function') renderTOS();
if (document.getElementById('simulatorBody') && typeof renderSimulator === 'function') renderSimulator();

updateStandaloneNavigation();
updateAccountUI();
setAuthMode('signin');

if (appState.plan === 'pro') {
  document.getElementById('proStatusLabel').textContent = 'ExamForge Pro';
  document.getElementById('proTierBadge').textContent = 'Active';
  const heroExamMeta = document.getElementById('heroExamMeta');
  if (heroExamMeta) {
    heroExamMeta.textContent =
      'CS 301 · Fall 2026 · 60 min · ExamForge Pro Active (XHIGH Reasoning)';
  }
}

document.querySelectorAll('.modal-backdrop').forEach((modal) => {
  modal.addEventListener('click', (event) => {
    if (event.target === modal) modal.classList.add('hidden');
  });
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    document.querySelectorAll('.modal-backdrop').forEach((modal) => modal.classList.add('hidden'));
  }
});
