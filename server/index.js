import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { initDb, getRoommates, updateRoommates, createPurchase, updatePurchase,
         deletePurchase, getPurchases, getBalances, settleUp, getSettlements,
         getMonthlySummary, verifyPassword, updatePassword, createSession, validateSession, deleteSession,
         deleteAllSessions, getSuggestions } from './db.js';

const app = express();
const PORT = process.env.PORT || 3004;
console.log("Server running on port: ", PORT)

app.use(cors());
app.use(express.json());

// Initialize DB on startup
initDb();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '..', 'dist')));
}

// --- Auth middleware ---
function requireAuth(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  const user = validateSession(auth.slice(7));
  if (!user) {
    return res.status(401).json({ error: 'Invalid or expired session' });
  }
  req.user = user;
  next();
}

// --- Auth endpoints ---
app.post('/api/auth/login', (req, res) => {
  const { id, password } = req.body;
  if (!id || !password) {
    return res.status(400).json({ error: 'id and password required' });
  }
  if (!verifyPassword(id, password)) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  const token = createSession(id);
  const user = getRoommates().find(r => r.id === id);
  res.json({ token, user });
});

app.get('/api/auth/me', (req, res) => {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) {
    return res.json(null);
  }
  res.json(validateSession(auth.slice(7)));
});

app.post('/api/auth/logout', requireAuth, (req, res) => {
  deleteSession(req.headers.authorization.slice(7));
  res.json({ ok: true });
});

app.put('/api/auth/password', requireAuth, (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'currentPassword and newPassword required' });
  }
  if (newPassword.length < 3) {
    return res.status(400).json({ error: 'Password must be at least 3 characters' });
  }
  if (!verifyPassword(req.user.id, currentPassword)) {
    return res.status(401).json({ error: 'Current password is incorrect' });
  }
  updatePassword(req.user.id, newPassword);
  deleteAllSessions(req.user.id);
  const newToken = createSession(req.user.id);
  res.json({ token: newToken });
});

// --- Roommates ---
app.get('/api/roommates', (req, res) => {
  res.json(getRoommates());
});

app.put('/api/roommates', requireAuth, (req, res) => {
  const { names } = req.body;
  if (!names || !Array.isArray(names) || names.length === 0) {
    return res.status(400).json({ error: 'names array required' });
  }
  const updated = updateRoommates(names.slice(0, 3));
  res.json(updated);
});

// --- Purchases ---
app.get('/api/purchases', (req, res) => {
  res.json(getPurchases());
});

app.post('/api/purchases', requireAuth, (req, res) => {
  const { amount, paid_by, note, split_type, split_with, purchase_date } = req.body;
  const parsedAmount = parseFloat(amount);
  if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) return res.status(400).json({ error: 'valid amount required' });
  if (!paid_by) return res.status(400).json({ error: 'paid_by (roommate id) required' });
  if (parseInt(paid_by) !== req.user.id) return res.status(403).json({ error: 'Cannot purchase as another user' });
  const split = split_type || 'shared';
  if (!['shared', 'personal', 'selective', 'delivery'].includes(split)) return res.status(400).json({ error: 'invalid split_type' });
  const date = purchase_date || new Date().toISOString().split('T')[0];
  const id = createPurchase({ amount: parsedAmount, paid_by: parseInt(paid_by), note, split_type: split, split_with: split_with || [], purchase_date: date });
  res.status(201).json({ id });
});

app.put('/api/purchases/:id', requireAuth, (req, res) => {
  const { amount, paid_by, note, split_type, split_with, purchase_date } = req.body;
  const parsedAmount = parseFloat(amount);
  if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) return res.status(400).json({ error: 'valid amount required' });
  if (parseInt(paid_by) !== req.user.id) return res.status(403).json({ error: 'Cannot update another user\'s purchase' });
  updatePurchase(parseInt(req.params.id), {
    amount: parsedAmount,
    paid_by: parseInt(paid_by),
    note, split_type, split_with: split_with || [], purchase_date
  });
  res.json({ ok: true });
});

app.delete('/api/purchases/:id', requireAuth, (req, res) => {
  deletePurchase(parseInt(req.params.id));
  res.json({ ok: true });
});

// --- Balances ---
app.get('/api/balances', (req, res) => {
  res.json(getBalances());
});

// --- Settlements ---
app.post('/api/settle', requireAuth, (req, res) => {
  settleUp();
  res.json({ ok: true });
});

app.get('/api/settlements', (req, res) => {
  res.json(getSettlements());
});

// --- Monthly summary ---
app.get('/api/monthly-summary', (req, res) => {
  res.json(getMonthlySummary());
});

// --- Suggestions ---
app.get('/api/purchases/suggestions', (req, res) => {
  res.json(getSuggestions(req.query.q || ''));
});

// --- SPA fallback ---
if (process.env.NODE_ENV === 'production') {
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'dist', 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`WG Groceries server running on http://localhost:${PORT}`);
});
