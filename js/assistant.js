// Multi-Turn AI Chatbot & Live Voice / Transcribe Integration
function appendChatBubble(role, text) {
  const box = document.getElementById('chatMessages');
  const div = document.createElement('div');
  div.className = `chat-bubble ${role}`;
  div.textContent = text;
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
  return div;
}

function buildLocalChatReply(message) {
 const prompt = message.toLowerCase();
 const totalQuestions = appState.questions.length;
 const multipleChoice = appState.questions.filter((question) => question.type === 'Multiple Choice');
 const bloomCounts = appState.questions.reduce((counts, question) => {
   counts[question.bloomsLevel] = (counts[question.bloomsLevel] || 0) + 1;
   return counts;
 }, {});

 if (/\b(bloom|taxonomy|cognitive level)\b/.test(prompt)) {
   const balance = Object.entries(bloomCounts)
     .map(([level, count]) => `${level}: ${count}`)
     .join(', ');
   return `Local coaching (demo): Your current bank has ${totalQuestions} questions (${balance || 'no Bloom levels assigned'}). Match each objective to an observable action, then vary recall, application, and higher-order analysis to fit the course outcomes.`;
 }
 if (/\b(distractors?|wrong answers?|multiple.choice|options?)\b/.test(prompt)) {
   const count = multipleChoice.length;
   return `Local coaching (demo): For plausible distractors, start from common misconceptions, keep each option parallel in length and grammar, and make sure only one answer is defensibly correct. There ${count === 1 ? 'is' : 'are'} ${count} multiple-choice ${count === 1 ? 'question' : 'questions'} in the current bank; review each distractor against the learning objective.`;
 }
 if (/\b(rubric|grading criteria|grade)\b/.test(prompt)) {
   return 'Local coaching (demo): Build a rubric around 3–5 observable criteria. Describe what excellent, adequate, and incomplete work looks like for each criterion, assign point values before grading, and check that the criteria measure the stated learning objective.';
 }
 if (/\b(align|alignment|objective|outcome)\b/.test(prompt)) {
   return 'Local coaching (demo): Check alignment in three steps: identify the learning outcome, choose an assessment task that requires the intended thinking, then write a scoring criterion that directly measures that outcome. Avoid testing content that was not part of the objective.';
 }
 if (/\b(exam|test|assessment|question bank|questions)\b/.test(prompt)) {
   return `Local coaching (demo): There are ${totalQuestions} questions in your current bank. Start with the course outcomes, decide the time and point budget, then balance item types and difficulty. Review clarity and scoring criteria before assigning the exam.`;
 }
 return 'Local coaching (demo): I can help you review Bloom’s alignment, improve distractors, design rubrics, or plan an assessment. Share a course objective or a draft question and I’ll suggest a practical next step.';
}

async function readChatStream(response, onDelta) {
 if (!response.body) throw new Error('The chat server returned an empty stream.');
 const reader = response.body.getReader();
 const decoder = new TextDecoder();
 let buffer = '';
 let answer = '';

 function readEvent(block) {
   const data = block.split(/\r?\n/)
     .filter((line) => line.startsWith('data:'))
     .map((line) => line.slice(5).trim())
     .filter(Boolean)
     .join('\n');
   if (!data || data === '[DONE]') return;
   const payload = JSON.parse(data);
   if (payload.error) throw new Error(payload.error);
   const delta = payload.delta || payload.textDelta || '';
   if (delta) {
     answer += delta;
     onDelta(answer);
   }
 }

 while (true) {
   const { value, done } = await reader.read();
   buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
   const events = buffer.split(/\r?\n\r?\n/);
   buffer = events.pop() || '';
   events.forEach(readEvent);
   if (done) break;
 }
 if (buffer.trim()) readEvent(buffer);
 if (!answer.trim()) throw new Error('The chat server returned no answer.');
 return answer.trim();
}

async function requestGeminiReply(message, taskMode, systemInstruction, replyBubble) {
 const response = await fetch('/api/ai/chat', {
   method: 'POST',
   headers: { 'Content-Type': 'application/json' },
   body: JSON.stringify({
     taskMode,
     systemInstruction,
     history: appState.chatHistory.slice(-20),
     message,
     examContext: {
       questions: appState.questions.slice(0, 20).map((question) => ({
         type: question.type,
         stem: question.stem,
         options: question.options,
         correctAnswer: question.correctAnswer,
         explanation: question.explanation,
         difficulty: question.difficulty,
         bloomsLevel: question.bloomsLevel,
         topic: question.topic,
         points: question.points,
       })),
       tosRows: appState.tosRows.slice(0, 20),
     },
   }),
 });
 if (!response.ok) {
   const payload = await response.json().catch(() => ({}));
   throw new Error(payload?.error || `Chat server returned HTTP ${response.status}.`);
 }

 if (response.headers.get('content-type')?.includes('text/event-stream')) {
   return readChatStream(response, (text) => {
     replyBubble.textContent = text;
   });
 }

 const payload = await response.json().catch(() => ({}));
 const answer = payload?.reply || payload?.text || payload?.message;
 if (typeof answer !== 'string' || !answer.trim()) {
   throw new Error('The chat server response did not contain a reply.');
 }
 return answer.trim();
}

const chatForm = document.getElementById('chatForm');
const chatInput = document.getElementById('chatInput');
const chatSubmit = document.getElementById('chatSubmit');
const chatConnectionStatus = document.getElementById('chatConnectionStatus');

fetch('/api/health')
 .then(async (response) => {
   if (!response.ok) throw new Error(`HTTP ${response.status}`);
   return response.json();
 })
 .then((health) => {
   chatConnectionStatus.textContent = health.aiConfigured
     ? 'Live Gemini is ready. Your question bank context is included with chat requests.'
     : 'Live Gemini is not configured. Local coaching is available; configure GEMINI_API_KEY on the server for AI replies.';
 })
 .catch(() => {
   chatConnectionStatus.textContent = 'AI server is unreachable. Local coaching is available; start the ExamForge server for Gemini replies.';
 });

chatForm.addEventListener('submit', async (event) => {
 event.preventDefault();
 const message = chatInput.value.trim();
 if (!message || chatSubmit.disabled) return;
 chatInput.value = '';

 appendChatBubble('user', message);
 const replyBubble = appendChatBubble('model', 'Thinking...');
 chatSubmit.disabled = true;
 chatInput.disabled = true;
 const taskMode = document.getElementById('chatModeSelect').value;
 const systemInstruction = document.getElementById('chatSystemInput').value;
 let reply;

 if (voiceModeActive) {
   voiceWaitingForReply = true;
   stopVoiceRecognition();
 }

 try {
   reply = await requestGeminiReply(message, taskMode, systemInstruction, replyBubble);
   chatConnectionStatus.textContent = 'Connected to the live AI server.';
 } catch (error) {
   console.warn('Live AI chat is unavailable; using local coaching instead.', error);
   reply = buildLocalChatReply(message);
   chatConnectionStatus.textContent =
     `Live Gemini unavailable: ${error.message} Local coaching is being used; it is not an AI-generated reply.`;
 }

 replyBubble.textContent = reply;
 appState.chatHistory.push(
   { role: 'user', text: message },
   { role: 'model', text: reply },
 );
 appState.chatHistory = appState.chatHistory.slice(-20);
 chatSubmit.disabled = false;
 chatInput.disabled = false;
 chatInput.focus();

 if (voiceModeActive) {
   speakAssistantReply(reply);
 }
});


const voiceConnectBtn = document.getElementById('voiceConnectBtn');
const voiceStatusText = document.getElementById('voiceStatusText');
const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
let voiceRecognition = null;
let voiceModeActive = false;
let voiceWaitingForReply = false;
let isRecognitionListening = false;

function stopVoiceRecognition() {
  if (voiceRecognition && isRecognitionListening) {
    voiceRecognition.stop();
  }
}

function startVoiceRecognition() {
  if (!voiceModeActive || voiceWaitingForReply || isRecognitionListening || !voiceRecognition) return;
  try {
    voiceRecognition.start();
  } catch (error) {
    if (error.name === 'InvalidStateError') return;
    voiceModeActive = false;
    voiceConnectBtn.textContent = 'Start Live Voice';
    voiceStatusText.textContent = `Could not start voice input: ${error.message}`;
    showToast('Could not start voice input. Check microphone permissions.', 'error');
  }
}

function speakAssistantReply(text) {
  if (!voiceModeActive) return;
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
    voiceWaitingForReply = false;
    voiceStatusText.textContent = 'Reply is ready in chat, but speech output is not supported by this browser.';
    startVoiceRecognition();
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.onstart = () => {
    voiceStatusText.textContent = 'Speaking reply...';
  };
  utterance.onend = () => {
    voiceWaitingForReply = false;
    if (voiceModeActive) {
      voiceStatusText.textContent = 'Listening for your next prompt...';
      startVoiceRecognition();
    }
  };
  utterance.onerror = (event) => {
    voiceWaitingForReply = false;
    voiceStatusText.textContent = `Could not speak the reply: ${event.error}.`;
    if (voiceModeActive) startVoiceRecognition();
  };
  window.speechSynthesis.speak(utterance);
}

function stopLiveVoice() {
  voiceModeActive = false;
  voiceWaitingForReply = false;
  voiceConnectBtn.textContent = 'Start Live Voice';
  if (window.speechSynthesis) window.speechSynthesis.cancel();
  stopVoiceRecognition();
  voiceStatusText.textContent = 'Live voice stopped.';
}

voiceConnectBtn.addEventListener('click', () => {
  if (voiceModeActive) {
    stopLiveVoice();
    return;
  }
  if (!SpeechRecognitionAPI) {
    voiceStatusText.textContent = 'Live voice input is not supported in this browser. You can still type and send chat messages.';
    showToast('Use a browser with Speech Recognition support for live voice.', 'error');
    return;
  }

  voiceRecognition = new SpeechRecognitionAPI();
  voiceRecognition.lang = 'en-US';
  voiceRecognition.continuous = false;
  voiceRecognition.interimResults = false;
  voiceRecognition.onstart = () => {
    isRecognitionListening = true;
    voiceStatusText.textContent = 'Listening for your prompt...';
  };
  voiceRecognition.onresult = (event) => {
    const transcript = Array.from(event.results)
      .slice(event.resultIndex)
      .filter((result) => result.isFinal)
      .map((result) => result[0].transcript.trim())
      .filter(Boolean)
      .join(' ');
    if (!transcript) return;

    voiceWaitingForReply = true;
    chatInput.value = transcript;
    voiceStatusText.textContent = `Heard: “${transcript}”`;
    chatForm.requestSubmit();
  };
  voiceRecognition.onerror = (event) => {
    isRecognitionListening = false;
    if (event.error === 'aborted') return;
    if (event.error === 'no-speech') {
      voiceStatusText.textContent = 'No speech detected. Listening again...';
      return;
    }
    voiceModeActive = false;
    voiceWaitingForReply = false;
    voiceConnectBtn.textContent = 'Start Live Voice';
    voiceStatusText.textContent = `Voice input stopped: ${event.error}. Check microphone permissions and try again.`;
    showToast(`Voice input stopped: ${event.error}.`, 'error');
  };
  voiceRecognition.onend = () => {
    isRecognitionListening = false;
    if (voiceModeActive && !voiceWaitingForReply) {
      window.setTimeout(startVoiceRecognition, 350);
    }
  };

  voiceModeActive = true;
  voiceConnectBtn.textContent = 'Stop Live Voice';
  voiceStatusText.textContent = 'Starting voice input...';
  startVoiceRecognition();
});
window.addEventListener('pagehide', stopLiveVoice);

let audioRecorder = null;
let audioChunks = [];
document.getElementById('recordAudioBtn').addEventListener('click', async (event) => {
  const button = event.currentTarget;
  const status = document.getElementById('voiceStatusText');

  if (audioRecorder && audioRecorder.state === 'recording') {
    audioRecorder.stop();
    button.textContent = 'Record Lecture Audio';
    status.textContent = 'Lecture recording saved locally.';
    return;
  }

  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    status.textContent = 'Audio recording is not supported by this browser.';
    showToast('Audio recording is not supported.', 'error');
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    audioChunks = [];
    audioRecorder = new MediaRecorder(stream);
    audioRecorder.addEventListener('dataavailable', (dataEvent) => {
      if (dataEvent.data.size) audioChunks.push(dataEvent.data);
    });
    audioRecorder.addEventListener('stop', () => {
      stream.getTracks().forEach((track) => track.stop());
      const blob = new Blob(audioChunks, { type: audioRecorder.mimeType || 'audio/webm' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `examforge-lecture-${new Date().toISOString().replace(/[:.]/g, '-')}.webm`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    audioRecorder.start();
    button.textContent = 'Stop & Download';
    status.textContent = 'Recording lecture audio...';
  } catch (error) {
    const reason = error.name === 'NotAllowedError'
      ? 'Microphone access was denied.'
      : error.name === 'NotFoundError'
        ? 'No microphone was found.'
        : `Could not start recording: ${error.message}`;
    status.textContent = reason;
    showToast(reason, 'error');
  }
});

