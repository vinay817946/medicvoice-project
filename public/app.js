const loginView = document.getElementById('loginView');
const dashboardView = document.getElementById('dashboardView');
const loginForm = document.getElementById('loginForm');
const loginMsg = document.getElementById('loginMsg');
const userEmailText = document.getElementById('userEmailText');
const logoutBtn = document.getElementById('logoutBtn');
const saveGuideBtn = document.getElementById('saveGuideBtn');
const guideMsg = document.getElementById('guideMsg');
const addMedicineBtn = document.getElementById('addMedicineBtn');
const medicineMsg = document.getElementById('medicineMsg');
const medicineList = document.getElementById('medicineList');
const liveClock = document.getElementById('liveClock');
const voiceBtn = document.getElementById('voiceBtn');
const voiceStatus = document.getElementById('voiceStatus');
const scanBtn = document.getElementById('scanBtn');
const scannerVideo = document.getElementById('scannerVideo');

let recognition = null;
let cameraStream = null;
let shouldKeepListening = false;
let speakingNow = false;
let loadedVoice = null;

const state = {
  email: localStorage.getItem('mv_email') || '',
  loggedIn: localStorage.getItem('mv_logged_in') === 'true',
  medicines: []
};

function loadPreferredVoice() {
  const voices = window.speechSynthesis ? window.speechSynthesis.getVoices() : [];
  loadedVoice =
    voices.find(v => /google us english|samantha|zira|aria/i.test(v.name)) ||
    voices.find(v => /english/i.test(v.lang || '')) ||
    voices[0] || null;
}

if ('speechSynthesis' in window) {
  loadPreferredVoice();
  window.speechSynthesis.onvoiceschanged = loadPreferredVoice;
}

function speak(text, afterSpeak) {
  if (!('speechSynthesis' in window)) {
    if (typeof afterSpeak === 'function') afterSpeak();
    return;
  }

  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = 'en-US';
  utter.rate = 1;
  utter.pitch = 1;
  if (loadedVoice) utter.voice = loadedVoice;

  speakingNow = true;
  window.speechSynthesis.cancel();
  utter.onend = () => {
    speakingNow = false;
    if (typeof afterSpeak === 'function') afterSpeak();
  };
  utter.onerror = () => {
    speakingNow = false;
    if (typeof afterSpeak === 'function') afterSpeak();
  };
  window.speechSynthesis.speak(utter);
}

function setMessage(el, text, isError = false) {
  el.textContent = text;
  el.style.color = isError ? '#ffb4bf' : '#5ee9ff';
}

function showDashboard() {
  loginView.classList.add('hidden');
  dashboardView.classList.remove('hidden');
  userEmailText.textContent = state.email || 'User';
  fetchMedicines();
}

function showLogin() {
  dashboardView.classList.add('hidden');
  loginView.classList.remove('hidden');
}

async function api(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Request failed');
  return data;
}

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value.trim();
  try {
    const data = await api('/api/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    state.email = data.user.email;
    state.loggedIn = true;
    localStorage.setItem('mv_email', state.email);
    localStorage.setItem('mv_logged_in', 'true');
    setMessage(loginMsg, 'Login successful');
    showDashboard();
    speak(`Hello ${state.email.split('@')[0]}. Login successful. Welcome to MedicVoice.`);
  } catch (err) {
    setMessage(loginMsg, err.message, true);
    speak('Login failed. Please check the main password.');
  }
});

logoutBtn.addEventListener('click', () => {
  localStorage.removeItem('mv_email');
  localStorage.removeItem('mv_logged_in');
  state.email = '';
  state.loggedIn = false;
  stopVoice();
  stopCamera();
  showLogin();
});

saveGuideBtn.addEventListener('click', async () => {
  const phone = document.getElementById('guidePhone').value.trim();
  try {
    await api('/api/guide', {
      method: 'POST',
      body: JSON.stringify({ phone })
    });
    setMessage(guideMsg, 'Guide number saved');
    speak('Command saved. Guide number updated.');
  } catch (err) {
    setMessage(guideMsg, err.message, true);
    speak(err.message);
  }
});

addMedicineBtn.addEventListener('click', async () => {
  const name = document.getElementById('medName').value.trim();
  const time = document.getElementById('medTime').value;
  try {
    await api('/api/medicines', {
      method: 'POST',
      body: JSON.stringify({ name, time })
    });
    document.getElementById('medName').value = '';
    document.getElementById('medTime').value = '';
    setMessage(medicineMsg, 'Medicine added successfully');
    speak(`Command saved. ${name} added for ${time}.`);
    fetchMedicines();
  } catch (err) {
    setMessage(medicineMsg, err.message, true);
    speak(err.message);
  }
});

async function fetchMedicines() {
  try {
    const data = await api('/api/medicines');
    state.medicines = data.medicines || [];
    document.getElementById('guidePhone').value = data.guidePhone || '';
    renderMedicines(data.now);
  } catch (err) {
    medicineList.innerHTML = `<div class="small-text">${err.message}</div>`;
  }
}

function renderMedicines(now) {
  liveClock.textContent = now || '--:--';
  if (!state.medicines.length) {
    medicineList.innerHTML = '<div class="small-text">No medicines added yet.</div>';
    return;
  }
  medicineList.innerHTML = state.medicines.map((med) => `
    <div class="medicine-card">
      <div class="medicine-main">
        <div class="medicine-title">${escapeHtml(med.name)}</div>
        <div class="medicine-meta">Scheduled at ${escapeHtml(med.time)}</div>
        <div class="status-pill ${med.taken ? 'status-done' : 'status-pending'}">${med.taken ? 'Taken' : 'Pending'}</div>
      </div>
      <div class="card-actions">
        ${med.taken ? '' : `<button class="mini-btn mini-primary" onclick="markTaken('${med.id}', '${encodeURIComponent(med.name)}')">Mark Taken</button>`}
        <button class="mini-btn mini-danger" onclick="deleteMedicine('${med.id}')">Delete</button>
      </div>
    </div>
  `).join('');
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

window.markTaken = async function (id, encodedName) {
  try {
    await api(`/api/medicines/${id}/take`, { method: 'POST' });
    const name = decodeURIComponent(encodedName);
    speak(`Okay. ${name} marked as taken.`);
    fetchMedicines();
  } catch (err) {
    setMessage(medicineMsg, err.message, true);
    speak(err.message);
  }
};

window.deleteMedicine = async function (id) {
  try {
    await api(`/api/medicines/${id}`, { method: 'DELETE' });
    speak('Okay. Medicine deleted.');
    fetchMedicines();
  } catch (err) {
    setMessage(medicineMsg, err.message, true);
    speak(err.message);
  }
};

function normalizeCommand(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[.,!?]/g, '')
    .trim();
}

function startVoice() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    setMessage(voiceStatus, 'Speech recognition is not supported on this device.', true);
    return;
  }

  stopVoice(false);
  shouldKeepListening = true;
  recognition = new SpeechRecognition();
  recognition.lang = 'en-US';
  recognition.continuous = true;
  recognition.interimResults = false;

  recognition.onstart = () => setMessage(voiceStatus, 'Voice assistant is listening...');
  recognition.onerror = () => setMessage(voiceStatus, 'Voice assistant error. Trying again...', true);
  recognition.onend = () => {
    if (shouldKeepListening) {
      setMessage(voiceStatus, 'Voice assistant is reconnecting...');
      setTimeout(() => {
        if (shouldKeepListening && !speakingNow) startVoice();
      }, 700);
    } else {
      setMessage(voiceStatus, 'Voice assistant stopped.');
    }
  };

  recognition.onresult = async (event) => {
    const heardText = event.results[event.results.length - 1][0].transcript;
    const command = normalizeCommand(heardText);
    setMessage(voiceStatus, `Heard: ${heardText}`);

    if (!command) return;

    if (command === 'hi' || command === 'hello' || command === 'hey' || command.includes('hello medicvoice') || command.includes('hi medicvoice')) {
      speak('Hello. I am ready.');
      return;
    }

    if (command === 'ok' || command === 'okay') {
      speak('Okay.');
      return;
    }

    if (command.includes('start listening')) {
      speak('Okay. I am listening.');
      return;
    }

    if ((command.startsWith('add ') || command.startsWith('save ')) && command.includes(' at ')) {
      const raw = command.startsWith('save ') ? command.slice(5) : command.slice(4);
      const parts = raw.split(' at ');
      const name = parts[0]?.trim();
      const time = parts[1]?.trim();
      if (name && time) {
        try {
          await api('/api/medicines', { method: 'POST', body: JSON.stringify({ name, time }) });
          speak(`Command saved. ${name} added at ${time}.`);
          fetchMedicines();
        } catch (err) {
          speak(err.message);
        }
        return;
      }
    }

    if (command.startsWith('i took ') || command.startsWith('mark ') || command.startsWith('complete ')) {
      const name = command.replace(/^i took /, '').replace(/^mark /, '').replace(/^complete /, '').replace(/ as taken$/, '').trim();
      const found = state.medicines.find((m) => m.name.toLowerCase() === name.toLowerCase());
      if (found) {
        await window.markTaken(found.id, encodeURIComponent(found.name));
      } else {
        speak(`No medicine named ${name}.`);
      }
      return;
    }

    if (command.includes('show medicines') || command.includes('medicine list') || command.includes('what are my medicines') || command.includes('today medicines')) {
      if (!state.medicines.length) {
        speak('You have no medicines scheduled today.');
      } else {
        const text = state.medicines.map((m) => `${m.name} at ${m.time}`).join('. ');
        speak(`Your medicines are ${text}.`);
      }
      return;
    }

    if (command.includes('what time') || command === 'time' || command.includes('current time')) {
      const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      speak(`The current time is ${now}.`);
      return;
    }

    if (command.includes('open scanner') || command.includes('open camera') || command === 'scan' || command.includes('scan medicine')) {
      openCamera();
      speak('Okay. Opening camera.');
      return;
    }

    if (command.includes('close camera') || command.includes('close scanner')) {
      stopCamera();
      speak('Okay. Camera closed.');
      return;
    }

    if (command.startsWith('save guide ') || command.startsWith('guide number ')) {
      const phone = command.replace(/^save guide /, '').replace(/^guide number /, '').trim();
      try {
        await api('/api/guide', {
          method: 'POST',
          body: JSON.stringify({ phone })
        });
        document.getElementById('guidePhone').value = phone;
        speak('Command saved. Guide number updated.');
      } catch (err) {
        speak(err.message);
      }
      return;
    }

    if (command.includes('stop listening') || command.includes('go offline')) {
      shouldKeepListening = false;
      speak('Okay. Voice assistant stopped.', () => stopVoice(false));
      voiceBtn.textContent = 'Start Voice';
      return;
    }

    speak('Sorry. I did not understand the command.');
  };

  recognition.start();
}

function stopVoice(updateButton = true) {
  shouldKeepListening = false;
  if (recognition) {
    recognition.onend = null;
    recognition.stop();
    recognition = null;
  }
  if (updateButton) voiceBtn.textContent = 'Start Voice';
}

voiceBtn.addEventListener('click', () => {
  if (recognition || shouldKeepListening) {
    stopVoice();
    setMessage(voiceStatus, 'Voice assistant stopped.');
  } else {
    startVoice();
    voiceBtn.textContent = 'Stop Voice';
    speak('Hello. Voice assistant started. I am listening.');
  }
});

async function openCamera() {
  try {
    if (cameraStream) stopCamera();
    cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    scannerVideo.srcObject = cameraStream;
    scannerVideo.style.display = 'block';
    scanBtn.textContent = 'Close Camera';
  } catch (_err) {
    setMessage(voiceStatus, 'Camera access denied or unavailable.', true);
    speak('Camera access denied or unavailable.');
  }
}

function stopCamera() {
  if (cameraStream) {
    cameraStream.getTracks().forEach((track) => track.stop());
    cameraStream = null;
  }
  scannerVideo.style.display = 'none';
  scannerVideo.srcObject = null;
  scanBtn.textContent = 'Open Camera';
}

scanBtn.addEventListener('click', () => {
  if (cameraStream) {
    stopCamera();
    speak('Okay. Camera closed.');
  } else {
    openCamera();
    speak('Okay. Opening camera.');
  }
});

setInterval(() => {
  const now = new Date();
  liveClock.textContent = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const currentHHMM = liveClock.textContent;
  state.medicines.forEach((med) => {
    if (med.time === currentHHMM && !med.taken && !med._spoken) {
      med._spoken = true;
      speak(`Reminder. It is time to take ${med.name}.`);
    }
  });
}, 1000);

if (state.loggedIn && state.email) {
  showDashboard();
} else {
  showLogin();
}
