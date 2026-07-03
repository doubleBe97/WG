import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { initDb, getRoommates, updateRoommates, createPurchase, updatePurchase,
         deletePurchase, getPurchases, getBalances, settleUp, getSettlements, getMonthlySummary } from './db.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Initialize DB on startup
initDb();

// Serve static build in production
const __dirname = path.dirname(fileURLToPath(import.meta.url));
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '..', 'dist')));
}

// Roommates
app.get('/api/roommates', (req, res) => {
  res.json(getRoommates());
});

app.put('/api/roommates', (req, res) => {
  const { names } = req.body;
  if (!names || !Array.isArray(names) || names.length === 0) {
    return res.status(400).json({ error: 'names array required' });
  }
  const updated = updateRoommates(names.slice(0, 3));
  res.json(updated);
});

// Purchases
app.get('/api/purchases', (req, res) => {
  res.json(getPurchases());
});

app.post('/api/purchases', (req, res) => {
  const { amount, paid_by, note, split_type, purchase_date } = req.body;
  const parsedAmount = parseFloat(amount);
  if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) return res.status(400).json({ error: 'valid amount required' });
  if (!paid_by) return res.status(400).json({ error: 'paid_by (roommate id) required' });
  const split = split_type || 'shared';
  if (!['shared', 'personal'].includes(split)) return res.status(400).json({ error: 'invalid split_type' });
  const date = purchase_date || new Date().toISOString().split('T')[0];
  const id = createPurchase({ amount: parsedAmount, paid_by: parseInt(paid_by), note, split_type: split, purchase_date: date });
  res.status(201).json({ id });
});

app.put('/api/purchases/:id', (req, res) => {
  const { amount, paid_by, note, split_type, purchase_date } = req.body;
  const parsedAmount = parseFloat(amount);
  if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) return res.status(400).json({ error: 'valid amount required' });
  updatePurchase(parseInt(req.params.id), {
    amount: parsedAmount,
    paid_by: parseInt(paid_by),
    note, split_type, purchase_date
  });
  res.json({ ok: true });
});

app.delete('/api/purchases/:id', (req, res) => {
  deletePurchase(parseInt(req.params.id));
  res.json({ ok: true });
});

// Balances
app.get('/api/balances', (req, res) => {
  res.json(getBalances());
});

// Settlements
app.post('/api/settle', (req, res) => {
  settleUp();
  res.json({ ok: true });
});

app.get('/api/settlements', (req, res) => {
  res.json(getSettlements());
});

// Monthly summary
app.get('/api/monthly-summary', (req, res) => {
  res.json(getMonthlySummary());
});

// SPA fallback
if (process.env.NODE_ENV === 'production') {
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'dist', 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`WG Groceries server running on http://localhost:${PORT}`);
});
