function renderTOS() {
  const tbody = document.getElementById('tosTableBody');
  tbody.innerHTML = '';
  appState.tosRows.forEach((row) => {
    const count = row.rem + row.und + row.app + row.ana + row.eval + row.cre;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${escapeHTML(row.topic)}</td>
      <td>${escapeHTML(row.objective)}</td>
      <td class="num">${row.hours}</td>
      <td class="num">${row.rem}</td>
      <td class="num">${row.und}</td>
      <td class="num">${row.app}</td>
      <td class="num">${row.ana}</td>
      <td class="num">${row.eval}</td>
      <td class="num">${row.cre}</td>
      <td class="num">${count * row.pts}</td>`;
    tbody.appendChild(tr);
  });
}

document.getElementById('addTosRowBtn').addEventListener('click', () => {
  appState.tosRows.push({
    topic: `Module ${appState.tosRows.length + 1}`,
    objective: 'Analyze algorithmic complexity',
    hours: 2, rem: 1, und: 1, app: 1, ana: 1, eval: 0, cre: 0, pts: 2,
  });
  renderTOS();
  saveState();
  showToast('TOS topic added.');
});

// Exam Simulator (Form A / Shuffled Form B)
