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

app.use(cors());
app.use(express.json());

// Ensure tables exist before any request hits a route.
app.use((req, res, next) => initDb().then(() => next()).catch(next));

const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
if (process.env.NODE_ENV === 'production' && !process.env.VERCEL) {
  app.use(express.static(path.join(__dirname, '..', 'dist')));
}

// --- Auth middleware ---
async function requireAuth(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  const user = await validateSession(auth.slice(7));
  if (!user) {
    return res.status(401).json({ error: 'Invalid or expired session' });
  }
  req.user = user;
  next();
}

// --- Auth endpoints ---
app.post('/api/auth/login', h(async (req, res) => {
  const { id, password } = req.body;
  if (!id || !password) {
    return res.status(400).json({ error: 'id and password required' });
  }
  if (!(await verifyPassword(id, password))) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  const token = await createSession(id);
  const user = (await getRoommates()).find(r => r.id === id);
  res.json({ token, user });
}));

app.get('/api/auth/me', h(async (req, res) => {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) {
    return res.json(null);
  }
  res.json(await validateSession(auth.slice(7)));
}));

app.post('/api/auth/logout', requireAuth, h(async (req, res) => {
  await deleteSession(req.headers.authorization.slice(7));
  res.json({ ok: true });
}));

app.put('/api/auth/password', requireAuth, h(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'currentPassword and newPassword required' });
  }
  if (newPassword.length < 3) {
    return res.status(400).json({ error: 'Password must be at least 3 characters' });
  }
  if (!(await verifyPassword(req.user.id, currentPassword))) {
    return res.status(401).json({ error: 'Current password is incorrect' });
  }
  await updatePassword(req.user.id, newPassword);
  await deleteAllSessions(req.user.id);
  const newToken = await createSession(req.user.id);
  res.json({ token: newToken });
}));

// --- Roommates ---
app.get('/api/roommates', h(async (req, res) => {
  res.json(await getRoommates());
}));

app.put('/api/roommates', requireAuth, h(async (req, res) => {
  const { names } = req.body;
  if (!names || !Array.isArray(names) || names.length === 0) {
    return res.status(400).json({ error: 'names array required' });
  }
  const updated = await updateRoommates(names.slice(0, 3));
  res.json(updated);
}));

// --- Purchases ---
app.get('/api/purchases', h(async (req, res) => {
  res.json(await getPurchases());
}));

app.post('/api/purchases', requireAuth, h(async (req, res) => {
  const { amount, paid_by, note, split_type, split_with, purchase_date } = req.body;
  const parsedAmount = parseFloat(amount);
  if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) return res.status(400).json({ error: 'valid amount required' });
  if (!paid_by) return res.status(400).json({ error: 'paid_by (roommate id) required' });
  if (parseInt(paid_by) !== req.user.id) return res.status(403).json({ error: 'Cannot purchase as another user' });
  const split = split_type || 'shared';
  if (!['shared', 'personal', 'selective', 'delivery'].includes(split)) return res.status(400).json({ error: 'invalid split_type' });
  const date = purchase_date || new Date().toISOString().split('T')[0];
  const id = await createPurchase({ amount: parsedAmount, paid_by: parseInt(paid_by), note, split_type: split, split_with: split_with || [], purchase_date: date });
  res.status(201).json({ id });
}));

app.put('/api/purchases/:id', requireAuth, h(async (req, res) => {
  const { amount, paid_by, note, split_type, split_with, purchase_date } = req.body;
  const parsedAmount = parseFloat(amount);
  if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) return res.status(400).json({ error: 'valid amount required' });
  if (parseInt(paid_by) !== req.user.id) return res.status(403).json({ error: 'Cannot update another user\'s purchase' });
  await updatePurchase(parseInt(req.params.id), {
    amount: parsedAmount,
    paid_by: parseInt(paid_by),
    note, split_type, split_with: split_with || [], purchase_date
  });
  res.json({ ok: true });
}));

app.delete('/api/purchases/:id', requireAuth, h(async (req, res) => {
  await deletePurchase(parseInt(req.params.id));
  res.json({ ok: true });
}));

// --- Balances ---
app.get('/api/balances', h(async (req, res) => {
  res.json(await getBalances());
}));

// --- Settlements ---
app.post('/api/settle', requireAuth, h(async (req, res) => {
  await settleUp();
  res.json({ ok: true });
}));

app.get('/api/settlements', h(async (req, res) => {
  res.json(await getSettlements());
}));

// --- Monthly summary ---
app.get('/api/monthly-summary', h(async (req, res) => {
  res.json(await getMonthlySummary());
}));

// --- Suggestions ---
app.get('/api/purchases/suggestions', h(async (req, res) => {
  res.json(await getSuggestions(req.query.q || ''));
}));

// --- SPA fallback (non-Vercel production only) ---
if (process.env.NODE_ENV === 'production' && !process.env.VERCEL) {
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'dist', 'index.html'));
  });
}

// --- Error handler ---
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`WG Groceries server running on http://localhost:${PORT}`);
  });
}

export default app;
