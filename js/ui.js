function renderAll() {
  if (document.getElementById('tab-dashboard')) renderDashboard();
  if (document.getElementById('stagedList')) renderStaged();
  if (document.getElementById('bankList')) renderBank();
  if (document.getElementById('tosTableBody')) renderTOS();
  if (document.getElementById('simulatorBody')) renderSimulator();
  const navBankCount = document.getElementById('navBankCount');
  if (navBankCount) navBankCount.textContent = appState.questions.length;
  saveState();
}

renderAll();
updateAccountUI();
setAuthMode('signin');
if (document.getElementById('paperSettingsSummary')) renderPaperSummary();
if (appState.plan === 'pro') {
  document.getElementById('proStatusLabel').textContent = 'ExamForge Pro';
  document.getElementById('proTierBadge').textContent = 'Active';
  const heroExamMeta = document.getElementById('heroExamMeta');
  if (heroExamMeta) {
    heroExamMeta.textContent = 'CS 301 · Fall 2026 · 60 min · ExamForge Pro Active (XHIGH Reasoning)';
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

const genCountInput = document.getElementById('genCount');
if (genCountInput) {
  genCountInput.addEventListener('change', (event) => {
    event.target.value = Math.max(1, Math.min(10, Number(event.target.value) || 1));
  });
}

