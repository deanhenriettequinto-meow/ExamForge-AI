function renderSimulator() {
  const body = document.getElementById('simulatorBody');
  const items = appState.simOrder || appState.questions;
  body.innerHTML = '';
  items.forEach((q, idx) => {
    const div = document.createElement('div');
    div.className = 'question-item';
    if (q.options?.length) {
      div.innerHTML = `<p class="question-stem">${idx + 1}. ${escapeHTML(q.stem)} (${escapeHTML(q.points)} pts)</p>` +
        q.options.map((opt) => `<label style="display:block;margin:4px 0;font-size:0.85rem;"><input type="radio" name="sim-${escapeHTML(q.id)}" value="${escapeHTML(opt)}" /> ${escapeHTML(opt)}</label>`).join('');
    } else {
      div.innerHTML = `<p class="question-stem">${idx + 1}. ${escapeHTML(q.stem)} (${escapeHTML(q.points)} pts)</p><input type="text" name="sim-${escapeHTML(q.id)}" placeholder="Enter answer..." style="width:100%;" />`;
    }
    body.appendChild(div);
  });
}

document.getElementById('shuffleFormBtn').addEventListener('click', () => {
  appState.simOrder = [...appState.questions].sort(() => Math.random() - 0.5);
  document.getElementById('simScoreBanner').classList.add('hidden');
  renderSimulator();
});

document.getElementById('gradeSimBtn').addEventListener('click', () => {
  const items = appState.simOrder || appState.questions;
  let earned = 0;
  let possible = 0;
  items.forEach((q) => {
    possible += q.points;
    const input = q.options?.length
      ? document.querySelector(`input[name="sim-${q.id}"]:checked`)
      : document.querySelector(`input[name="sim-${q.id}"]`);
    if (input && input.value.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase()) {
      earned += q.points;
    }
  });
  const banner = document.getElementById('simScoreBanner');
  banner.textContent = `Simulation Score: ${earned} / ${possible} pts (${possible ? Math.round((earned / possible) * 100) : 0}%)`;
  banner.classList.remove('hidden');
});

