const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const MAIN_PASSWORD = process.env.MAIN_PASSWORD || 'medicvoice123';

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

let guidePhone = '';
let medicines = [];

function currentTimeHHMM() {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

setInterval(() => {
  const now = currentTimeHHMM();
  medicines = medicines.map((med) => {
    if (med.time === now && !med.alerted && !med.taken) {
      return { ...med, alerted: true };
    }
    return med;
  });
}, 60000);

app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ success: false, message: 'Email and password are required' });
  }
  if (password !== MAIN_PASSWORD) {
    return res.status(401).json({ success: false, message: 'Invalid main password' });
  }
  return res.json({ success: true, user: { email } });
});

app.post('/api/guide', (req, res) => {
  guidePhone = String(req.body.phone || '').trim();
  res.json({ success: true, guidePhone });
});

app.post('/api/medicines', (req, res) => {
  const { name, time } = req.body;
  if (!name || !time) {
    return res.status(400).json({ success: false, message: 'Medicine name and time are required' });
  }
  const medicine = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    name: String(name).trim(),
    time: String(time).trim(),
    taken: false,
    alerted: false
  };
  medicines.push(medicine);
  res.json({ success: true, medicine });
});

app.post('/api/medicines/bulk', (req, res) => {
  const items = Array.isArray(req.body.items) ? req.body.items : [];
  const created = [];
  for (const item of items) {
    if (item && item.name && item.time) {
      created.push({
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
        name: String(item.name).trim(),
        time: String(item.time).trim(),
        taken: false,
        alerted: false
      });
    }
  }
  medicines.push(...created);
  res.json({ success: true, medicines: created });
});

app.post('/api/medicines/:id/take', (req, res) => {
  const med = medicines.find((item) => item.id === req.params.id);
  if (!med) {
    return res.status(404).json({ success: false, message: 'Medicine not found' });
  }
  med.taken = true;
  res.json({ success: true, medicine: med });
});

app.delete('/api/medicines/:id', (req, res) => {
  medicines = medicines.filter((item) => item.id !== req.params.id);
  res.json({ success: true });
});

app.get('/api/medicines', (_req, res) => {
  res.json({ success: true, medicines, guidePhone, now: currentTimeHHMM() });
});

app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`MedicVoice app running on http://localhost:${PORT}`);
  console.log(`Main password: ${MAIN_PASSWORD}`);
});
