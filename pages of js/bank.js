// Question Bank (Search, Filter, Validate, Edit, Delete)
const pendingBloomsFilter = sessionStorage.getItem('examforge-bank-blooms-filter');
if (pendingBloomsFilter) {
  const bloomsFilter = document.getElementById('bankBloomsFilter');
  if (Array.from(bloomsFilter.options).some((option) => option.value === pendingBloomsFilter)) {
    bloomsFilter.value = pendingBloomsFilter;
  }
  sessionStorage.removeItem('examforge-bank-blooms-filter');
}

document.getElementById('bankSearch').addEventListener('input', renderBank);
document.getElementById('bankBloomsFilter').addEventListener('change', renderBank);
document.getElementById('editPaperBtn').addEventListener('click', openPaperEditor);
document.getElementById('exportPaperBtn').addEventListener('click', exportPaper);
document.getElementById('closePaperModalBtn').addEventListener('click', () => {
  document.getElementById('paperModal').classList.add('hidden');
});

function openPaperEditor() {
  document.getElementById('paperSchoolName').value = appState.paper.schoolName;
  document.getElementById('paperTitle').value = appState.paper.title;
  document.getElementById('paperCourse').value = appState.paper.course;
  document.getElementById('paperInstructions').value = appState.paper.instructions;
  updatePaperLogoPreview();
  document.getElementById('paperModal').classList.remove('hidden');
}

function updatePaperLogoPreview() {
  const image = document.getElementById('paperLogoPreview');
  const removeButton = document.getElementById('removePaperLogoBtn');
  if (isSafeLogoDataURL(appState.paper.logo)) {
    image.src = appState.paper.logo;
    image.classList.remove('hidden');
    removeButton.classList.remove('hidden');
  } else {
    image.removeAttribute('src');
    image.classList.add('hidden');
    removeButton.classList.add('hidden');
  }
}

document.getElementById('paperLogo').addEventListener('change', (event) => {
  const file = event.target.files[0];
  if (!file) return;
  if (!['image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(file.type)) {
    showToast('Choose a PNG, JPEG, GIF, or WebP image for the school logo.', 'error');
    event.target.value = '';
    return;
  }
  if (file.size > 1024 * 1024) {
    showToast('The logo must be 1 MB or smaller.', 'error');
    event.target.value = '';
    return;
  }
  const reader = new FileReader();
  reader.addEventListener('load', () => {
    appState.paper.logo = String(reader.result);
    updatePaperLogoPreview();
  });
  reader.addEventListener('error', () => showToast('The selected logo could not be read.', 'error'));
  reader.readAsDataURL(file);
});

document.getElementById('removePaperLogoBtn').addEventListener('click', () => {
  appState.paper.logo = '';
  document.getElementById('paperLogo').value = '';
  updatePaperLogoPreview();
});

document.getElementById('paperForm').addEventListener('submit', (event) => {
  event.preventDefault();
  appState.paper.schoolName = document.getElementById('paperSchoolName').value.trim();
  appState.paper.title = document.getElementById('paperTitle').value.trim() || 'Examination';
  appState.paper.course = document.getElementById('paperCourse').value.trim();
  appState.paper.instructions = document.getElementById('paperInstructions').value.trim();
  document.getElementById('paperModal').classList.add('hidden');
  saveState();
  renderPaperSummary();
  showToast('Exam paper settings saved.');
});

function getFilteredBankQuestions() {
  const query = document.getElementById('bankSearch').value.trim().toLowerCase();
  const blooms = document.getElementById('bankBloomsFilter').value;
  return appState.questions.filter((q) => {
    const matchText = !query || q.stem.toLowerCase().includes(query) || q.topic.toLowerCase().includes(query);
    return matchText && (blooms === 'All' || q.bloomsLevel === blooms);
  });
}

function renderPaperSummary() {
  const school = appState.paper.schoolName || 'School name not set';
  const course = appState.paper.course || 'Course not set';
  document.getElementById('paperSettingsSummary').textContent =
    `${school} · ${appState.paper.title} · ${course}${appState.paper.logo ? ' · Logo added' : ''}`;
}

function getPaperDocument(questions) {
  const { schoolName, title, course, instructions, logo } = appState.paper;
  const questionMarkup = questions.map((question, index) => {
    const options = question.options?.length
      ? `<ol type="A">${question.options.map((option) => `<li>${escapeHTML(option)}</li>`).join('')}</ol>`
      : '<div class="answer-lines">____________________________________________________________</div><div class="answer-lines">____________________________________________________________</div>';
    return `<article class="exam-question">
      <p><strong>${index + 1}.</strong> ${escapeHTML(question.stem)} <span class="points">(${escapeHTML(question.points)} pts)</span></p>
      ${options}
    </article>`;
  }).join('');
  const safeLogo = isSafeLogoDataURL(logo) ? logo : '';
  const logoMarkup = safeLogo ? `<img class="school-logo" src="${safeLogo}" alt="School logo">` : '';
  const identityMarkup = `<div class="student-details">
    <span>Name: __________________________________________</span>
    <span>Date: __________________</span>
    <span>Score: __________ / ${questions.reduce((sum, question) => sum + (Number(question.points) || 0), 0)}</span>
  </div>`;
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHTML(title)}</title>
    <style>
      body{font-family:Arial,sans-serif;color:#111;max-width:780px;margin:36px auto;padding:0 28px;font-size:12pt;line-height:1.55}
      header{display:flex;align-items:center;gap:18px;border-bottom:2px solid #222;padding-bottom:14px;margin-bottom:18px}
      .school-logo{width:88px;height:88px;object-fit:contain}
      .school-name{font-size:14pt;font-weight:bold;margin:0 0 4px}
      h1{font-size:20pt;margin:0 0 5px}
      .course,.instructions{margin:5px 0}
      .student-details{display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;border:1px solid #aaa;padding:12px;margin:20px 0}
      .exam-question{margin:20px 0;break-inside:avoid}
      .exam-question p{margin:0 0 8px}
      ol{margin:6px 0 0;padding-left:28px}
      li{padding:2px 0}
      .points{white-space:nowrap}
      .answer-lines{margin:9px 0;color:#555}
      @media print{body{margin:0 auto;padding:0 12mm}.exam-question{break-inside:avoid}}
    </style></head><body>
    <header>${logoMarkup}<div>${schoolName ? `<p class="school-name">${escapeHTML(schoolName)}</p>` : ''}
      <h1>${escapeHTML(title)}</h1>${course ? `<p class="course">${escapeHTML(course)}</p>` : ''}</div></header>
    ${identityMarkup}
    ${instructions ? `<p class="instructions"><strong>Instructions:</strong> ${escapeHTML(instructions)}</p>` : ''}
    <main>${questionMarkup || '<p>No questions match the current bank filters.</p>'}</main>
    </body></html>`;
}

function downloadFile(contents, filename, mimeType) {
  const url = URL.createObjectURL(new Blob([contents], { type: mimeType }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportPaper() {
  const questions = getFilteredBankQuestions();
  if (!questions.length) {
    showToast('There are no questions to export with the current filters.', 'error');
    return;
  }
  const format = document.getElementById('exportFormat').value;
  const documentHTML = getPaperDocument(questions);
  const filenameBase = (appState.paper.title || 'exam-paper')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'exam-paper';

  if (format === 'txt') {
    const lines = [
      appState.paper.schoolName,
      appState.paper.title,
      appState.paper.course,
      '',
      `Instructions: ${appState.paper.instructions}`,
      '',
      'Name: ____________________________________    Date: ______________',
      '',
      ...questions.flatMap((question, index) => [
        `${index + 1}. ${question.stem} (${question.points} pts)`,
        ...(question.options?.length ? question.options.map((option, optionIndex) =>
          `   ${String.fromCharCode(65 + optionIndex)}. ${option}`) : ['   Answer: __________________________________________']),
        '',
      ]),
    ].filter((line) => line !== undefined);
    downloadFile(lines.join('\r\n'), `${filenameBase}.txt`, 'text/plain;charset=utf-8');
    showToast('Text exam paper exported.');
    return;
  }

  if (format === 'doc') {
    downloadFile(`\ufeff${documentHTML}`, `${filenameBase}.doc`, 'application/msword;charset=utf-8');
    showToast('Word-compatible document exported.');
    return;
  }

  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    showToast('Allow pop-ups to open the PDF print window.', 'error');
    return;
  }
  printWindow.document.open();
  printWindow.document.write(documentHTML);
  printWindow.document.close();
  window.setTimeout(() => {
    printWindow.focus();
    printWindow.print();
  }, 300);
}

function renderBank() {
  const list = document.getElementById('bankList');
  const filtered = getFilteredBankQuestions();

  if (!filtered.length) {
    list.innerHTML = '<p class="muted-sm">No matching questions found.</p>';
    return;
  }

  list.innerHTML = '';
  filtered.forEach((q, idx) => {
    const item = document.createElement('div');
    item.className = 'question-item';
    const optionsHtml = q.options?.length
      ? `<ol type="A" class="options-list">${q.options.map((o) => `<li>${escapeHTML(o)}${o === q.correctAnswer ? ' <strong>(Correct)</strong>' : ''}</li>`).join('')}</ol>`
      : `<div class="muted-sm">Answer: ${escapeHTML(q.correctAnswer)}</div>`;

    item.innerHTML = `
      <div class="question-meta">
        <span>#${idx + 1} · ${escapeHTML(q.type)} · ${escapeHTML(q.bloomsLevel)} · ${escapeHTML(q.difficulty)} · ${escapeHTML(q.points)} pts</span>
        <div class="filter-row no-print">
          <button type="button" class="btn-outline-sm" data-validate="${q.id}">Validate</button>
          <button type="button" class="btn-outline-sm" data-edit="${q.id}">Edit</button>
          <button type="button" class="btn-outline-sm" data-delete="${q.id}">Delete</button>
        </div>
      </div>
      <p class="question-stem">${escapeHTML(q.stem)}</p>
      ${optionsHtml}
      ${q.validationNote ? `<div class="validation-note">Validation: ${q.validationNote}</div>` : ''}`;

    item.querySelector('[data-validate]').addEventListener('click', () => validateQuestion(q.id));
    item.querySelector('[data-edit]').addEventListener('click', () => openEditModal(q.id));
    item.querySelector('[data-delete]').addEventListener('click', () => {
      if (window.confirm('Delete this question from the bank?')) {
        appState.questions = appState.questions.filter((x) => x.id !== q.id);
        renderAll();
        showToast('Question deleted.');
      }
    });
    list.appendChild(item);
  });
}

function validateQuestion(id) {
  const q = appState.questions.find((x) => x.id === id);
  if (!q) return;
  const issues = [];
  if (!q.stem || q.stem.length < 12) issues.push('Stem too short');
  if (!q.correctAnswer) issues.push('Missing answer key');
  if (q.type === 'Multiple Choice' && q.options?.length) {
    const avgOther = q.options.filter((o) => o !== q.correctAnswer).reduce((s, o) => s + o.length, 0) / Math.max(1, q.options.length - 1);
    if (q.correctAnswer.length > avgOther * 1.45) issues.push('Length bias on correct option');
  }
  const dup = appState.questions.some((other) => other.id !== q.id && other.stem.toLowerCase() === q.stem.toLowerCase());
  if (dup) issues.push('Duplicate stem detected');
  q.validationNote = issues.length ? `Needs Attention (${issues.join('; ')})` : 'Passed completeness, clarity & distractor balance';
  renderAll();
}

// Edit Modal
function openEditModal(id) {
  const q = appState.questions.find((x) => x.id === id);
  if (!q) return;
  document.getElementById('editQuestionId').value = q.id;
  document.getElementById('editStem').value = q.stem;
  document.getElementById('editAnswer').value = q.correctAnswer;
  document.getElementById('editExplanation').value = q.explanation || '';
  document.getElementById('editModal').classList.remove('hidden');
}

document.getElementById('closeEditModalBtn').addEventListener('click', () => {
  document.getElementById('editModal').classList.add('hidden');
});

document.getElementById('editForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const id = document.getElementById('editQuestionId').value;
  const q = appState.questions.find((x) => x.id === id);
  if (q) {
    q.stem = document.getElementById('editStem').value.trim();
    q.correctAnswer = document.getElementById('editAnswer').value.trim();
    q.explanation = document.getElementById('editExplanation').value.trim();
  }
  document.getElementById('editModal').classList.add('hidden');
  renderAll();
  showToast('Question changes saved.');
});

// TOS Builder
