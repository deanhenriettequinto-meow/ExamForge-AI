// Question Generation (uses /api/ai/generate if configured, else local template synthesis)
const MAX_SOURCE_FILE_SIZE = 20 * 1024 * 1024;
const MAX_SOURCE_TEXT_LENGTH = 12000;
const MAX_DOCUMENT_SECTIONS = 100;
const GUEST_CREDITS_KEY = 'examforge-guest-credits-v1';
const GUEST_CREDIT_LIMIT = 500;
const parserPromises = new Map();
let importedSourceText = '';
let importedSourceName = '';
let generationBusy = false;

function readGuestCreditBalance() {
  let serialized;
  try {
    serialized = localStorage.getItem(GUEST_CREDITS_KEY);
  } catch {
    throw new Error('Guest credits could not be read from this browser.');
  }
  if (serialized === null) return GUEST_CREDIT_LIMIT;

  try {
    const saved = JSON.parse(serialized);
    if (!saved || !Number.isInteger(saved.remaining) || saved.remaining < 0 || saved.remaining > GUEST_CREDIT_LIMIT) {
      throw new Error();
    }
    return saved.remaining;
  } catch {
    throw new Error('Guest credit data is invalid. Clear this browser’s guest credit data and try again.');
  }
}

function saveGuestCreditBalance(remaining) {
  if (!Number.isInteger(remaining) || remaining < 0 || remaining > GUEST_CREDIT_LIMIT) {
    throw new Error('A valid guest credit balance could not be saved.');
  }
  try {
    localStorage.setItem(GUEST_CREDITS_KEY, JSON.stringify({ remaining }));
  } catch {
    throw new Error('Guest credits could not be saved in this browser.');
  }
}

function updateGenerationCreditStatus() {
  const status = document.getElementById('generationCreditStatus');
  const accountLink = document.getElementById('generationCreditLink');
  const generateButton = document.getElementById('generateSubmitBtn');
  const signedIn = Boolean(appState.user.signedIn);
  accountLink.classList.toggle('hidden', signedIn);

  if (signedIn) {
    status.textContent = 'Unlimited question generation while signed in.';
    generateButton.disabled = generationBusy;
    return;
  }

  try {
    const remaining = readGuestCreditBalance();
    status.textContent = remaining === 0
      ? 'No guest credits remaining. Sign in or create an account for unlimited generation.'
      : `${remaining} of ${GUEST_CREDIT_LIMIT} guest credits remaining (1 per generated question; no automatic reset).`;
    generateButton.disabled = generationBusy || remaining === 0;
  } catch (error) {
    status.textContent = error.message;
    generateButton.disabled = true;
  }
}

updateGenerationCreditStatus();
window.addEventListener('examforge-auth-change', updateGenerationCreditStatus);
window.addEventListener('storage', (event) => {
  if (event.key === GUEST_CREDITS_KEY) updateGenerationCreditStatus();
});

function loadDocumentParser(url, globalName, label) {
  if (window[globalName]) return Promise.resolve(window[globalName]);
  if (!parserPromises.has(url)) {
    parserPromises.set(url, new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = url;
      script.async = true;
      script.addEventListener('load', () => {
        if (window[globalName]) {
          resolve(window[globalName]);
        } else {
          parserPromises.delete(url);
          reject(new Error(`The ${label} could not be initialized.`));
        }
      }, { once: true });
      script.addEventListener('error', () => {
        parserPromises.delete(url);
        reject(new Error(`The ${label} could not be loaded. Check your internet connection and try again.`));
      }, { once: true });
      document.head.appendChild(script);
    }));
  }
  return parserPromises.get(url);
}

function normalizeSourceText(text) {
  const normalized = text
    .replace(/\u0000/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!normalized) throw new Error('No readable text was found in this file.');
  return {
    text: normalized.slice(0, MAX_SOURCE_TEXT_LENGTH),
    truncated: normalized.length > MAX_SOURCE_TEXT_LENGTH,
  };
}

async function extractPdfText(file) {
  const pdfjs = await loadDocumentParser(
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
    'pdfjsLib',
    'PDF reader',
  );
  pdfjs.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const pageLimit = Math.min(pdf.numPages, MAX_DOCUMENT_SECTIONS);
  const pageTexts = [];
  try {
    for (let pageNumber = 1; pageNumber <= pageLimit; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      pageTexts.push(content.items.map((item) => {
        const text = typeof item.str === 'string' ? item.str : '';
        return `${text}${item.hasEOL ? '\n' : ' '}`;
      }).join(''));
    }
  } finally {
    await pdf.destroy();
  }
  return { text: pageTexts.join('\n'), sectionsRead: pageLimit, totalSections: pdf.numPages, label: 'pages' };
}

async function extractPowerPointText(file) {
  const JSZip = await loadDocumentParser(
    'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',
    'JSZip',
    'PowerPoint reader',
  );
  const archive = await JSZip.loadAsync(await file.arrayBuffer());
  const slides = Object.keys(archive.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
    .sort((left, right) => {
      const leftNumber = Number(left.match(/slide(\d+)\.xml$/)[1]);
      const rightNumber = Number(right.match(/slide(\d+)\.xml$/)[1]);
      return leftNumber - rightNumber;
    })
    .slice(0, MAX_DOCUMENT_SECTIONS);
  if (!slides.length) throw new Error('No readable slides were found. Choose a .pptx file.');

  const slideTexts = [];
  for (const [index, path] of slides.entries()) {
    const xml = await archive.file(path).async('text');
    const parsed = new DOMParser().parseFromString(xml, 'application/xml');
    if (parsed.querySelector('parsererror')) {
      throw new Error(`Slide ${index + 1} could not be read.`);
    }
    const words = Array.from(parsed.getElementsByTagNameNS('*', 't'))
      .map((node) => node.textContent.trim())
      .filter(Boolean);
    if (words.length) slideTexts.push(`Slide ${index + 1}: ${words.join(' ')}`);
  }
  return {
    text: slideTexts.join('\n'),
    sectionsRead: slides.length,
    totalSections: Object.keys(archive.files).filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name)).length,
    label: 'slides',
  };
}

document.getElementById('sourceDocument').addEventListener('change', async (event) => {
  const file = event.target.files[0];
  if (!file) return;

  const status = document.getElementById('sourceDocumentStatus');
  const preview = document.getElementById('sourcePreview');
  importedSourceText = '';
  importedSourceName = '';
  preview.classList.add('hidden');

  try {
    if (file.size > MAX_SOURCE_FILE_SIZE) {
      throw new Error('The file must be 20 MB or smaller.');
    }
    status.textContent = 'Reading your file in this browser...';
    const extension = file.name.toLowerCase().split('.').pop();
    let result;
    if (extension === 'pdf') {
      result = await extractPdfText(file);
    } else if (extension === 'pptx') {
      result = await extractPowerPointText(file);
    } else {
      throw new Error('Choose a PDF or a modern PowerPoint (.pptx) file.');
    }

    const normalized = normalizeSourceText(result.text);
    importedSourceText = normalized.text;
    importedSourceName = file.name;
    document.getElementById('sourcePreviewText').textContent =
      `${importedSourceText.slice(0, 2400)}${importedSourceText.length > 2400 ? '\n\n[Preview shortened]' : ''}`;
    preview.classList.remove('hidden');
    const limitNote = result.totalSections > result.sectionsRead
      ? ` Only the first ${result.sectionsRead} ${result.label} were read.`
      : '';
    const textNote = normalized.truncated
      ? ` Text was limited to ${MAX_SOURCE_TEXT_LENGTH.toLocaleString()} characters.`
      : '';
    status.textContent =
      `Read ${result.sectionsRead} ${result.label} from ${file.name}; ${importedSourceText.length.toLocaleString()} characters are ready.${limitNote}${textNote}`;
    event.target.value = '';
  } catch (error) {
    event.target.value = '';
    status.textContent = error.message || 'The selected file could not be read.';
    showToast(status.textContent, 'error');
  }
});

function synthesizeLocalQuestions(payload) {
  const topic = payload.topic || 'the selected topic';
  const subject = payload.subject || 'the course';
  const source = payload.learningObjectives || '';
  const sourceHint = source
    .replace(/Uploaded source material \([^)]+\):/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  const context = sourceHint ? ` Based on the provided material: ${sourceHint.slice(0, 220)}${sourceHint.length > 220 ? '...' : ''}` : '';
  const stems = {
    'Multiple Choice': [
      `Which statement best describes a key principle of ${topic}?`,
      `Which action demonstrates ${payload.bloomsTarget.toLowerCase()} thinking about ${topic}?`,
      `In ${subject}, which option is most consistent with ${topic}?`,
    ],
    'True or False': [
      `The central principle of ${topic} can be applied consistently within ${subject}.`,
      `Every statement about ${topic} should be accepted without checking the underlying conditions.`,
      `${payload.bloomsTarget} thinking is relevant when analyzing examples of ${topic}.`,
    ],
    Identification: [
      `Identify the primary concept demonstrated in the study of ${topic}.`,
      `Name the key term that should be used when analyzing ${topic}.`,
      `State the main principle that supports accurate reasoning about ${topic}.`,
    ],
    Essay: [
      `Explain ${topic} and support your explanation with a relevant example.`,
      `Analyze how ${topic} applies within ${subject}, including one limitation or exception.`,
      `Compare two applications of ${topic} and justify which is most appropriate in a given scenario.`,
    ],
  };
  const typeStems = stems[payload.questionTypes[0]] || stems.Identification;
  const mcOptions = [
    `Apply the stated principle of ${topic}`,
    `Ignore the stated principle and rely on an unrelated rule`,
    `Assume that all examples follow the same exception`,
    `Reverse the conditions described by ${topic}`,
  ];

  return Array.from({ length: payload.count }, (_, index) => {
    const stem = `${typeStems[index % typeStems.length]}${context}`;
    const isMC = payload.questionTypes[0] === 'Multiple Choice';
    const isTF = payload.questionTypes[0] === 'True or False';
    const correctAnswer = isMC
      ? mcOptions[0]
      : isTF
        ? 'True'
        : `${topic} is the key concept or principle demonstrated by the material, with a factual explanation and a relevant example.`;
    return {
      id: `q-${window.crypto?.randomUUID?.() || `${Date.now()}-${index}-${Math.random().toString(36).slice(2)}`}`,
      type: payload.questionTypes[0],
      stem,
      options: isMC ? [...mcOptions] : isTF ? ['True', 'False'] : [],
      correctAnswer,
      explanation: `Use the learning objective for ${topic} to verify the response and require direct evidence from the source material.`,
      difficulty: payload.difficulty,
      bloomsLevel: payload.bloomsTarget,
      topic,
      points: payload.questionTypes[0] === 'Essay' ? 10 : payload.questionTypes[0] === 'True or False' ? 1 : 2,
      approved: false,
    };
  });
}

document.getElementById('generateForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('generateSubmitBtn');
  const countInput = document.getElementById('genCount');
  const requestedCount = Math.max(1, Math.min(10, Math.trunc(Number(countInput.value) || 1)));
  countInput.value = requestedCount;
  const isUnlimited = Boolean(appState.user.signedIn);
  let guestBalance = null;

  if (!isUnlimited) {
    try {
      guestBalance = readGuestCreditBalance();
    } catch (error) {
      document.getElementById('generationCreditStatus').textContent = error.message;
      showToast(error.message, 'error');
      updateGenerationCreditStatus();
      return;
    }
    if (guestBalance < requestedCount) {
      const message = `Only ${guestBalance} guest credit${guestBalance === 1 ? '' : 's'} ${guestBalance === 1 ? 'remains' : 'remain'}. Reduce the question count or sign in for unlimited generation.`;
      document.getElementById('generationCreditStatus').textContent = message;
      showToast(message, 'error');
      return;
    }
  }

  generationBusy = true;
  updateGenerationCreditStatus();
  btn.disabled = true;
  btn.textContent = 'Generating...';

  const payload = {
    subject: document.getElementById('genSubject').value.trim(),
    topic: document.getElementById('genTopic').value.trim(),
    learningObjectives: [
      document.getElementById('genObjectives').value.trim(),
      importedSourceText ? `Uploaded source material (${importedSourceName}):\n${importedSourceText}` : '',
    ].filter(Boolean).join('\n\n'),
    questionTypes: [document.getElementById('genType').value],
    difficulty: document.getElementById('genDifficulty').value,
    bloomsTarget: document.getElementById('genBlooms').value,
    count: requestedCount,
  };

  const generationStatus = document.getElementById('generationStatus');
  let generatedCount = 0;
  try {
    const res = await fetch('/api/ai/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || `AI server returned HTTP ${res.status}.`);
    if (!Array.isArray(data?.generated)) throw new Error('The generation server returned an invalid response.');
    const generated = data.generated.slice(0, payload.count);
    if (!generated.length) throw new Error('The generation server returned no questions.');
    appState.staged = [...generated, ...appState.staged];
    generatedCount = generated.length;
    generationStatus.textContent =
      `Gemini generated ${generatedCount} question${generatedCount === 1 ? '' : 's'}. Review every answer before using them in an exam.`;
  } catch (error) {
    const generated = synthesizeLocalQuestions(payload);
    appState.staged = [...generated, ...appState.staged];
    generatedCount = generated.length;
    generationStatus.textContent =
      `Live Gemini was unavailable (${error.message}). Generated ${generatedCount} local template question${generatedCount === 1 ? '' : 's'} for review.`;
    showToast('Live Gemini was unavailable; local draft questions were generated.', 'error');
  } finally {
    generationBusy = false;
    btn.textContent = 'Generate Questions';
    renderStaged();
    updateGenerationCreditStatus();
  }

  if (!isUnlimited && generatedCount > 0) {
    try {
      const remaining = Math.max(0, readGuestCreditBalance() - generatedCount);
      saveGuestCreditBalance(remaining);
      updateGenerationCreditStatus();
      showToast(`Used ${generatedCount} credit${generatedCount === 1 ? '' : 's'}. ${remaining} guest credit${remaining === 1 ? '' : 's'} remain.`);
    } catch (error) {
      document.getElementById('generationCreditStatus').textContent =
        `Questions were generated, but the credit balance could not be saved: ${error.message}`;
      showToast(error.message, 'error');
    }
  }
});

function renderStaged() {
  const container = document.getElementById('stagedList');
  if (appState.staged.length === 0) {
    container.innerHTML = '<p class="muted-sm">No staged questions yet. Generate items on the left.</p>';
    return;
  }
  container.innerHTML = '';
  appState.staged.forEach((q) => {
    const el = document.createElement('div');
    el.className = 'question-item';
    const optionsMarkup = q.options?.length
      ? `<ol type="A" class="options-list">${q.options.map((option) => `<li>${escapeHTML(option)}</li>`).join('')}</ol>`
      : '';
    el.innerHTML = `
      <div class="question-meta">
        <span>${escapeHTML(q.type)} · ${escapeHTML(q.bloomsLevel)} · ${escapeHTML(q.difficulty)} · ${escapeHTML(q.points)} pts</span>
        <button type="button" class="btn-outline-sm" data-save-staged="${q.id}">Save to Bank</button>
      </div>
      <p class="question-stem">${escapeHTML(q.stem)}</p>
      ${optionsMarkup}
      <div class="muted-sm">Answer: ${escapeHTML(q.correctAnswer)}</div>`;
    el.querySelector('[data-save-staged]').addEventListener('click', () => {
      appState.questions.unshift(q);
      appState.staged = appState.staged.filter((item) => item.id !== q.id);
      renderStaged();
      renderAll();
    });
    container.appendChild(el);
  });
}

document.getElementById('saveAllStagedBtn').addEventListener('click', () => {
  if (!appState.staged.length) return;
  appState.questions = [...appState.staged, ...appState.questions];
  appState.staged = [];
  renderStaged();
  renderAll();
  showToast('Staged questions saved to the bank.');
});

