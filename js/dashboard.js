// Render Dashboard
function renderDashboard() {
  const qs = appState.questions;
  const total = qs.length;
  const approved = qs.filter((q) => q.approved).length;
  const points = qs.reduce((s, q) => s + q.points, 0);
  const higher = qs.filter((q) => ['Apply', 'Analyze', 'Evaluate', 'Create'].includes(q.bloomsLevel)).length;
  const validated = qs.filter((q) => Boolean(q.validationNote)).length;

  document.getElementById('navBankCount').textContent = total;
  document.getElementById('kpiTotal').textContent = total;
  document.getElementById('kpiApproved').textContent = `${approved} approved`;
  document.getElementById('kpiPoints').textContent = points;
  document.getElementById('kpiCountLabel').textContent = `${total} items`;
  document.getElementById('kpiHigherOrder').textContent = total ? `${Math.round((higher / total) * 100)}%` : '0%';
  document.getElementById('kpiValidated').textContent = validated;

  // Bloom's SVG Donut
  const chart = document.getElementById('bloomsChart');
  const legend = document.getElementById('bloomsLegend');
  chart.innerHTML = '<circle cx="90" cy="90" r="64" fill="none" stroke="rgba(148,163,184,0.2)" stroke-width="24" />';
  legend.innerHTML = '';
  const circ = 2 * Math.PI * 64;
  let offset = 0;

  Object.keys(BLOOMS_COLORS).forEach((level) => {
    const count = qs.filter((q) => q.bloomsLevel === level).length;
    const pct = total ? Math.round((count / total) * 100) : 0;
    if (count > 0) {
      const dash = (count / total) * circ;
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('cx', '90');
      circle.setAttribute('cy', '90');
      circle.setAttribute('r', '64');
      circle.setAttribute('fill', 'none');
      circle.setAttribute('stroke', BLOOMS_COLORS[level]);
      circle.setAttribute('stroke-width', '24');
      circle.setAttribute('stroke-dasharray', `${dash} ${circ - dash}`);
      circle.setAttribute('stroke-dashoffset', `${-offset}`);
      chart.appendChild(circle);
      offset += dash;
    }

    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'legend-item';
    row.innerHTML = `<span><span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${BLOOMS_COLORS[level]};margin-right:8px;"></span>${level}</span><span class="mono-count">${count} (${pct}%)</span>`;
    row.addEventListener('click', () => {
      const bankFilter = document.getElementById('bankBloomsFilter');
      if (bankFilter) {
        bankFilter.value = level;
        switchTab('bank');
        renderBank();
      } else {
        sessionStorage.setItem('examforge-bank-blooms-filter', level);
        navigateToTab('bank');
      }
    });
    legend.appendChild(row);
  });

  // Difficulty Calibration Bars
  const bars = document.getElementById('difficultyBars');
  bars.innerHTML = '';
  const gradients = {
    Easy: 'linear-gradient(90deg, #10b981, #14b8a6)',
    Medium: 'linear-gradient(90deg, #2563eb, #6366f1)',
    Hard: 'linear-gradient(90deg, #f59e0b, #f97316)',
  };

  ['Easy', 'Medium', 'Hard'].forEach((diff) => {
    const count = qs.filter((q) => q.difficulty === diff).length;
    const pct = total ? Math.round((count / total) * 100) : 0;
    const div = document.createElement('div');
    div.innerHTML = `
      <div style="display:flex;justify-content:space-between;font-size:0.8rem;">
        <span>${diff}</span>
        <span class="mono-count">${count} (${pct}%)</span>
      </div>
      <div class="bar-track">
        <div class="bar-fill" style="width:${pct}%;background:${gradients[diff]}"></div>
      </div>`;
    bars.appendChild(div);
  });
}

