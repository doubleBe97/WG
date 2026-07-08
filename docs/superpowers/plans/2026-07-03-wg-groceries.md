# WG Groceries Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A lightweight shared-grocery tracking SPA for 3 flatmates, backed by SQLite, usable on kitchen phones.

**Architecture:** Express server with `better-sqlite3` serves REST API on `:3001`. Vite dev server on `:5173` proxies `/api/*` to Express. In production, Express serves the built client static files.

**Tech Stack:** React 18, Vite, Tailwind CSS 3, Framer Motion, Lucide React, Express, better-sqlite3, pnpm

## Global Constraints

- Default roommate names: "Bahaa", "Diaa", "Nils" (3 editable names stored in DB)
- Dark mode default, slide-toggle in header, persisted in localStorage + prefers-color-scheme
- Amounts in EUR, displayed with `€` prefix
- Purchase form default split type: "shared"
- Mobile-first, touch targets min 44px
- No auth, no user accounts — session-based name picker
- All API responses JSON, errors as `{ error: "message" }`

---

### Task 1: Scaffold Project + Install Dependencies

**Files:**
- Create: `package.json`
- Create: `vite.config.js`
- Create: `tailwind.config.js`
- Create: `postcss.config.js`
- Create: `index.html`
- Create: `start.sh`

- [ ] **Step 1: Create package.json with all dependencies**

```json
{
  "name": "wg-groceries",
  "private": true,
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "concurrently \"pnpm run dev:server\" \"pnpm run dev:client\"",
    "dev:server": "node --watch server/index.js",
    "dev:client": "vite",
    "build": "vite build",
    "start": "node server/index.js",
    "postinstall": "cd server && pnpm install"
  },
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "framer-motion": "^11.0.0",
    "lucide-react": "^0.400.0",
    "lenis": "^1.1.0"
  },
  "devDependencies": {
    "@vitejs/plugin-react": "^4.3.0",
    "vite": "^5.4.0",
    "tailwindcss": "^3.4.0",
    "postcss": "^8.4.0",
    "autoprefixer": "^10.4.0",
    "concurrently": "^8.2.0"
  }
}
```

- [ ] **Step 2: Create vite.config.js**

```js
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3005,
    proxy: {
      '/api': 'http://localhost:3004'
    }
  }
})
```

- [ ] **Step 3: Create tailwind.config.js**

```js
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        display: ['"DM Serif Display"', 'serif'],
        body: ['Outfit', 'sans-serif'],
      },
      colors: {
        accent: '#c76b4a',
        'accent-dark': '#a8553a',
        cream: '#faf6f0',
        charcoal: '#1a1a1a',
      },
    },
  },
  plugins: [],
}
```

- [ ] **Step 4: Create postcss.config.js**

```js
export default {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
}
```

- [ ] **Step 5: Create index.html**

```html
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <meta name="theme-color" content="#1a1a1a" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=Outfit:wght@300;400;500;600&display=swap" rel="stylesheet" />
    <title>WG Groceries</title>
  </head>
  <body class="bg-cream dark:bg-charcoal text-charcoal dark:text-cream font-body">
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>
```

- [ ] **Step 6: Create start.sh**

```bash
#!/usr/bin/env bash
# Install server deps, then start both server and client
cd "$(dirname "$0")"
pnpm install
pnpm run dev
```

- [ ] **Step 7: Install everything**

Run:
```bash
cd "C:\Users\Ben\Desktop\deepclaud creations\WG-app"
pnpm install
```

---

### Task 2: Server — SQLite Database Layer

**Files:**
- Create: `server/db.js`

This file owns the SQLite schema, initialization, and all query functions. It exports named functions the API routes call.

- [ ] **Step 1: Create server/db.js with schema + all query functions**

```js
import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, '..', 'data', 'wg.db');

let db;

export function initDb() {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

  db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS roommates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS purchases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      amount REAL NOT NULL CHECK(amount > 0),
      paid_by INTEGER NOT NULL REFERENCES roommates(id),
      note TEXT DEFAULT '',
      split_type TEXT NOT NULL CHECK(split_type IN ('shared', 'personal')),
      purchase_date TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      deleted INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS settlements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      settled_at TEXT DEFAULT (datetime('now')),
      total_shared REAL NOT NULL,
      summary TEXT NOT NULL
    );
  `);

  // Seed default roommates if empty
  const count = db.prepare('SELECT COUNT(*) as c FROM roommates').get();
  if (count.c === 0) {
    const insert = db.prepare('INSERT INTO roommates (name) VALUES (?)');
    insert.run('Bahaa');
    insert.run('Diaa');
    insert.run('Nils');
  }

  return db;
}

export function getRoommates() {
  return db.prepare('SELECT id, name FROM roommates ORDER BY id').all();
}

export function updateRoommates(names) {
  const tx = db.transaction((names) => {
    db.prepare('DELETE FROM roommates').run();
    const insert = db.prepare('INSERT INTO roommates (name) VALUES (?)');
    for (const name of names) {
      insert.run(name.trim());
    }
  });
  tx(names);
  return getRoommates();
}

export function createPurchase({ amount, paid_by, note, split_type, purchase_date }) {
  const stmt = db.prepare(`
    INSERT INTO purchases (amount, paid_by, note, split_type, purchase_date)
    VALUES (?, ?, ?, ?, ?)
  `);
  const result = stmt.run(amount, paid_by, note || '', split_type, purchase_date);
  return result.lastInsertRowid;
}

export function updatePurchase(id, { amount, paid_by, note, split_type, purchase_date }) {
  db.prepare(`
    UPDATE purchases
    SET amount = ?, paid_by = ?, note = ?, split_type = ?, purchase_date = ?
    WHERE id = ? AND deleted = 0
  `).run(amount, paid_by, note || '', split_type, purchase_date, id);
}

export function deletePurchase(id) {
  db.prepare('UPDATE purchases SET deleted = 1 WHERE id = ?').run(id);
}

export function getPurchases() {
  return db.prepare(`
    SELECT p.id, p.amount, p.paid_by, r.name AS paid_by_name, p.note,
           p.split_type, p.purchase_date, p.created_at
    FROM purchases p
    JOIN roommates r ON r.id = p.paid_by
    WHERE p.deleted = 0
    ORDER BY p.purchase_date DESC, p.created_at DESC
  `).all();
}

export function getBalances() {
  const roommates = getRoommates();
  const sharedTotal = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) AS total
    FROM purchases
    WHERE split_type = 'shared' AND deleted = 0
  `).get().total;

  const perPerson = roommates.map(r => {
    const paid = db.prepare(`
      SELECT COALESCE(SUM(amount), 0) AS total
      FROM purchases
      WHERE split_type = 'shared' AND paid_by = ? AND deleted = 0
    `).get(r.id).total;

    const fairShare = sharedTotal / roommates.length;
    const net = paid - fairShare;

    return {
      id: r.id,
      name: r.name,
      total_paid_shared: Math.round(paid * 100) / 100,
      fair_share: Math.round(fairShare * 100) / 100,
      net_balance: Math.round(net * 100) / 100,
    };
  });

  return {
    per_person: perPerson,
    total_shared_spent: Math.round(sharedTotal * 100) / 100,
  };
}

export function settleUp() {
  const balances = getBalances();
  const totalShared = balances.total_shared_spent;
  const summary = JSON.stringify(balances.per_person);

  const tx = db.transaction(() => {
    // Soft-delete all shared purchases
    db.prepare("UPDATE purchases SET deleted = 1 WHERE split_type = 'shared' AND deleted = 0").run();
    // Record settlement
    db.prepare('INSERT INTO settlements (total_shared, summary) VALUES (?, ?)').run(totalShared, summary);
  });
  tx();
}

export function getSettlements() {
  return db.prepare('SELECT * FROM settlements ORDER BY settled_at DESC').all();
}

export function getMonthlySummary() {
  return db.prepare(`
    SELECT strftime('%Y-%m', purchase_date) AS month,
           r.name,
           SUM(CASE WHEN p.split_type = 'shared' THEN p.amount ELSE 0 END) AS shared_amount,
           SUM(CASE WHEN p.split_type = 'personal' THEN p.amount ELSE 0 END) AS personal_amount
    FROM purchases p
    JOIN roommates r ON r.id = p.paid_by
    WHERE p.deleted = 0
    GROUP BY month, r.name
    ORDER BY month DESC, r.name
  `).all();
}
```

- [ ] **Step 2: Create server database directory**

```bash
mkdir -p "C:\Users\Ben\Desktop\deepclaud creations\WG-app\data"
```

---

### Task 3: Server — Express API Routes

**Files:**
- Create: `server/index.js`
- Create: `server/package.json`

- [ ] **Step 1: Create server/package.json**

```json
{
  "name": "wg-groceries-server",
  "private": true,
  "type": "module",
  "dependencies": {
    "better-sqlite3": "^11.0.0",
    "express": "^4.21.0",
    "cors": "^2.8.5"
  }
}
```

- [ ] **Step 2: Create server/index.js with all API routes**

```js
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
  if (!amount || amount <= 0) return res.status(400).json({ error: 'valid amount required' });
  if (!paid_by) return res.status(400).json({ error: 'paid_by (roommate id) required' });
  const split = split_type || 'shared';
  if (!['shared', 'personal'].includes(split)) return res.status(400).json({ error: 'invalid split_type' });
  const date = purchase_date || new Date().toISOString().split('T')[0];
  const id = createPurchase({ amount: parseFloat(amount), paid_by: parseInt(paid_by), note, split_type: split, purchase_date: date });
  res.status(201).json({ id });
});

app.put('/api/purchases/:id', (req, res) => {
  const { amount, paid_by, note, split_type, purchase_date } = req.body;
  if (!amount || amount <= 0) return res.status(400).json({ error: 'valid amount required' });
  updatePurchase(parseInt(req.params.id), {
    amount: parseFloat(amount),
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
```

- [ ] **Step 3: Install server dependencies**

```bash
cd "C:\Users\Ben\Desktop\deepclaud creations\WG-app\server"
pnpm install
```

- [ ] **Step 4: Test server starts**

```bash
cd "C:\Users\Ben\Desktop\deepclaud creations\WG-app"
node server/index.js
```
Expected: "WG Groceries server running on http://localhost:3001"
Verify with: `curl http://localhost:3001/api/roommates` → returns 3 names

---

### Task 4: Frontend — Theme System, CSS Variables + Entry Point

**Files:**
- Create: `src/main.jsx`
- Create: `src/index.css`
- Create: `src/hooks/useTheme.js`

- [ ] **Step 1: Create src/index.css**

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  --bg-primary: #faf6f0;
  --bg-secondary: #f0ebe3;
  --bg-card: #ffffff;
  --text-primary: #1a1a1a;
  --text-secondary: #6b6258;
  --accent: #c76b4a;
  --accent-hover: #a8553a;
  --border: #e5ddd3;
  --badge-shared: #c76b4a;
  --badge-personal: #8b8b8b;
  --positive: #2d8a4e;
  --negative: #c74a4a;
}

.dark {
  --bg-primary: #1a1a1a;
  --bg-secondary: #222222;
  --bg-card: #2a2a2a;
  --text-primary: #f0ebe3;
  --text-secondary: #a09888;
  --accent: #c76b4a;
  --accent-hover: #d88465;
  --border: #3a3a3a;
  --badge-shared: #c76b4a;
  --badge-personal: #6b6b6b;
  --positive: #4ade80;
  --negative: #f87171;
}

html {
  scroll-behavior: smooth;
}

body {
  background-color: var(--bg-primary);
  color: var(--text-primary);
  font-family: 'Outfit', sans-serif;
  -webkit-tap-highlight-color: transparent;
}

/* Remove number input spinners */
input[type="number"]::-webkit-inner-spin-button,
input[type="number"]::-webkit-outer-spin-button {
  -webkit-appearance: none;
  margin: 0;
}
input[type="number"] {
  -moz-appearance: textfield;
}
```

- [ ] **Step 2: Create src/hooks/useTheme.js**

```js
import { useState, useEffect } from 'react';

export function useTheme() {
  const [isDark, setIsDark] = useState(() => {
    const stored = localStorage.getItem('wg-theme');
    if (stored) return stored === 'dark';
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('wg-theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  const toggleTheme = () => setIsDark(prev => !prev);

  return { isDark, toggleTheme };
}
```

- [ ] **Step 3: Create src/main.jsx**

```jsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
```

---

### Task 5: Frontend — ThemeToggle + Header Components

**Files:**
- Create: `src/components/ThemeToggle.jsx`
- Create: `src/components/Header.jsx`

- [ ] **Step 1: Create src/components/ThemeToggle.jsx**

```jsx
import { Sun, Moon } from 'lucide-react';

export default function ThemeToggle({ isDark, onToggle }) {
  return (
    <button
      onClick={onToggle}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="relative w-14 h-7 rounded-full bg-neutral-300 dark:bg-neutral-600 transition-colors duration-300 flex-shrink-0"
    >
      <span
        className={`
          absolute top-0.5 left-0.5 w-6 h-6 rounded-full bg-white shadow
          flex items-center justify-center
          transition-transform duration-300
          ${isDark ? 'translate-x-7' : 'translate-x-0'}
        `}
      >
        {isDark ? (
          <Moon size={12} className="text-neutral-700" />
        ) : (
          <Sun size={12} className="text-amber-500" />
        )}
      </span>
    </button>
  );
}
```

- [ ] **Step 2: Create src/components/Header.jsx**

```jsx
import ThemeToggle from './ThemeToggle';
import { ShoppingBasket } from 'lucide-react';

export default function Header({ isDark, onToggleTheme, sessionName, onLogout }) {
  return (
    <header className="sticky top-0 z-30 bg-[var(--bg-primary)]/95 backdrop-blur-sm border-b border-[var(--border)]">
      <div className="max-w-lg mx-auto px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShoppingBasket size={20} className="text-[var(--accent)]" />
          <h1 className="font-display text-lg">WG Groceries</h1>
        </div>
        <div className="flex items-center gap-3">
          {sessionName && (
            <div className="flex items-center gap-2">
              <span className="text-sm text-[var(--text-secondary)]">{sessionName}</span>
              <button
                onClick={onLogout}
                className="text-xs text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors"
              >
                change
              </button>
            </div>
          )}
          <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />
        </div>
      </div>
    </header>
  );
}
```

---

### Task 6: Frontend — NamePicker Component

**Files:**
- Create: `src/components/NamePicker.jsx`

This is the session picker — shown when no user session is set. Tap a name to log purchases as that person.

- [ ] **Step 1: Create src/components/NamePicker.jsx**

```jsx
import { ShoppingBasket, Pizza } from 'lucide-react';
import { motion } from 'framer-motion';

export default function NamePicker({ roommates, onSelect, onRename, onServerError }) {
  const handleRename = (id, currentName) => {
    const newName = prompt('Edit name:', currentName);
    if (newName && newName.trim() && newName.trim() !== currentName) {
      onRename(id, newName.trim());
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 gap-8">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="text-center"
      >
        <div className="flex justify-center mb-4">
          <div className="w-16 h-16 rounded-full bg-[var(--accent)]/10 flex items-center justify-center">
            <Pizza size={32} className="text-[var(--accent)]" />
          </div>
        </div>
        <h1 className="font-display text-2xl mb-2">WG Groceries</h1>
        <p className="text-[var(--text-secondary)] text-sm">Who's shopping?</p>
      </motion.div>

      <div className="flex flex-col gap-3 w-full max-w-xs">
        {roommates.map((r, i) => (
          <motion.button
            key={r.id}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 + i * 0.08, duration: 0.3 }}
            onClick={() => onSelect(r)}
            className="group relative w-full py-4 px-5 rounded-xl bg-[var(--bg-card)] border border-[var(--border)]
                       text-left font-medium text-base shadow-sm
                       hover:border-[var(--accent)] hover:shadow-md
                       active:scale-[0.98] transition-all duration-200"
          >
            {r.name}
            <span
              onClick={(e) => { e.stopPropagation(); handleRename(r.id, r.name); }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--text-secondary)]
                         opacity-0 group-hover:opacity-100 transition-opacity"
            >
              edit
            </span>
          </motion.button>
        ))}
      </div>
    </div>
  );
}
```

---

### Task 7: Frontend — PurchaseForm Component

**Files:**
- Create: `src/components/PurchaseForm.jsx`

Compact inline form — always visible above the purchase list. Auto-focuses amount input.

- [ ] **Step 1: Create src/components/PurchaseForm.jsx**

```jsx
import { useState, useRef } from 'react';
import { Plus } from 'lucide-react';
import { motion } from 'framer-motion';

export default function PurchaseForm({ roommates, sessionId, onSubmit }) {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [splitType, setSplitType] = useState('shared');
  const [purchaseDate, setPurchaseDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(false);
  const amountRef = useRef(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!amount || parseFloat(amount) <= 0) return;
    setLoading(true);
    try {
      await onSubmit({
        amount: parseFloat(amount),
        paid_by: sessionId,
        note,
        split_type: splitType,
        purchase_date: purchaseDate,
      });
      setAmount('');
      setNote('');
      setSplitType('shared');
      amountRef.current?.focus();
    } catch (err) {
      // error handled by parent
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.form
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      onSubmit={handleSubmit}
      className="bg-[var(--bg-card)] border border-[var(--border)] rounded-xl p-4 space-y-3 shadow-sm"
    >
      <div className="flex gap-3">
        {/* Amount input */}
        <div className="relative flex-1">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] font-medium">€</span>
          <input
            ref={amountRef}
            type="number"
            step="0.01"
            min="0.01"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full h-12 pl-8 pr-4 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border)]
                       text-lg font-medium outline-none focus:border-[var(--accent)] transition-colors
                       [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            autoFocus
            inputMode="decimal"
          />
        </div>

        {/* Split toggle */}
        <select
          value={splitType}
          onChange={(e) => setSplitType(e.target.value)}
          className="h-12 px-3 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border)]
                     text-sm font-medium outline-none focus:border-[var(--accent)] transition-colors"
          aria-label="Split type"
        >
          <option value="shared">3-way</option>
          <option value="personal">Mine</option>
        </select>

        {/* Submit */}
        <button
          type="submit"
          disabled={loading || !amount}
          className="h-12 px-4 rounded-lg bg-[var(--accent)] text-white font-medium
                     hover:bg-[var(--accent-hover)] disabled:opacity-40 disabled:cursor-not-allowed
                     transition-all active:scale-95 flex items-center gap-1.5"
        >
          <Plus size={18} />
        </button>
      </div>

      {/* Note input */}
      <div className="flex gap-2">
        <input
          type="text"
          placeholder="What did you buy? (optional)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="flex-1 h-10 px-3 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border)]
                     text-sm outline-none focus:border-[var(--accent)] transition-colors"
        />
        <input
          type="date"
          value={purchaseDate}
          onChange={(e) => setPurchaseDate(e.target.value)}
          className="h-10 px-2 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border)]
                     text-xs outline-none focus:border-[var(--accent)] transition-colors w-32"
        />
      </div>
    </motion.form>
  );
}
```

---

### Task 8: Frontend — BalanceCards Component

**Files:**
- Create: `src/components/BalanceCards.jsx`

3 cards showing each person's balance. Color-coded: green = owed money, red = owes money, neutral = settled.

- [ ] **Step 1: Create src/components/BalanceCards.jsx**

```jsx
import { motion } from 'framer-motion';

function formatEur(amount) {
  return `€${Math.abs(amount).toFixed(2)}`;
}

export default function BalanceCards({ balances, sessionId, loading }) {
  if (loading) {
    return (
      <div className="grid grid-cols-3 gap-2">
        {[1,2,3].map(i => (
          <div key={i} className="h-24 rounded-xl bg-[var(--bg-card)] border border-[var(--border)] animate-pulse" />
        ))}
      </div>
    );
  }

  if (!balances?.per_person?.length) return null;

  return (
    <div className="grid grid-cols-3 gap-2">
      {balances.per_person.map((person, i) => {
        const isMe = person.id === sessionId;
        const net = person.net_balance;
        const isSettled = net === 0;
        const isOwed = net > 0;

        return (
          <motion.div
            key={person.id}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08, duration: 0.3 }}
            className={`rounded-xl p-3 border transition-all duration-200 ${
              isMe
                ? 'bg-[var(--accent)]/5 border-[var(--accent)]/20'
                : 'bg-[var(--bg-card)] border-[var(--border)]'
            }`}
          >
            <div className="text-xs text-[var(--text-secondary)] truncate">
              {person.name}{isMe ? ' (you)' : ''}
            </div>
            <div className="mt-1">
              <span className={`font-display text-lg ${
                isSettled ? 'text-[var(--text-secondary)]' :
                isOwed ? 'text-[var(--positive)]' : 'text-[var(--negative)]'
              }`}>
                {isSettled ? '€0' : `${isOwed ? '+' : '-'}${formatEur(net)}`}
              </span>
            </div>
            <div className="text-[10px] text-[var(--text-secondary)] mt-0.5">
              paid €{person.total_paid_shared.toFixed(2)}
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
```

---

### Task 9: Frontend — PurchaseList + PurchaseItem Components

**Files:**
- Create: `src/components/PurchaseItem.jsx`
- Create: `src/components/PurchaseList.jsx`

List of purchases, newest first. Each row shows date, payer, amount, note, split badge. Tap to expand/edit. Swipe/click to delete.

- [ ] **Step 1: Create src/components/PurchaseItem.jsx**

```jsx
import { useState } from 'react';
import { Pencil, Trash2, Check, X } from 'lucide-react';
import { motion } from 'framer-motion';

export default function PurchaseItem({ purchase, roommates, onUpdate, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState(purchase.amount.toString());
  const [note, setNote] = useState(purchase.note);
  const [splitType, setSplitType] = useState(purchase.split_type);
  const [paidBy, setPaidBy] = useState(purchase.paid_by);

  const handleSave = () => {
    if (!amount || parseFloat(amount) <= 0) return;
    onUpdate(purchase.id, {
      amount: parseFloat(amount),
      paid_by: paidBy,
      note,
      split_type: splitType,
      purchase_date: purchase.purchase_date,
    });
    setEditing(false);
  };

  const handleCancel = () => {
    setAmount(purchase.amount.toString());
    setNote(purchase.note);
    setSplitType(purchase.split_type);
    setPaidBy(purchase.paid_by);
    setEditing(false);
  };

  const formatDate = (dateStr) => {
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  };

  if (editing) {
    return (
      <motion.div
        initial={{ opacity: 0, height: 0 }}
        animate={{ opacity: 1, height: 'auto' }}
        className="bg-[var(--bg-card)] border border-[var(--accent)] rounded-xl p-3 space-y-2"
      >
        <div className="flex gap-2">
          <div className="relative flex-1">
            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-[var(--text-secondary)]">€</span>
            <input type="number" step="0.01" value={amount}
              onChange={e => setAmount(e.target.value)}
              className="w-full h-9 pl-5 pr-2 rounded-lg bg-[var(--bg-secondary)] text-sm outline-none" />
          </div>
          <select value={splitType} onChange={e => setSplitType(e.target.value)}
            className="h-9 px-2 rounded-lg bg-[var(--bg-secondary)] text-xs outline-none">
            <option value="shared">3-way</option>
            <option value="personal">Mine</option>
          </select>
          <select value={paidBy} onChange={e => setPaidBy(Number(e.target.value))}
            className="h-9 px-2 rounded-lg bg-[var(--bg-secondary)] text-xs outline-none">
            {roommates.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </div>
        <input type="text" value={note} onChange={e => setNote(e.target.value)}
          placeholder="Note" className="w-full h-8 px-2 rounded-lg bg-[var(--bg-secondary)] text-xs outline-none" />
        <div className="flex gap-2 justify-end">
          <button onClick={handleSave}
            className="h-8 px-3 rounded-lg bg-[var(--positive)] text-white text-xs font-medium flex items-center gap-1">
            <Check size={14} /> Save
          </button>
          <button onClick={handleCancel}
            className="h-8 px-3 rounded-lg bg-[var(--bg-secondary)] text-[var(--text-secondary)] text-xs flex items-center gap-1">
            <X size={14} /> Cancel
          </button>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      layout
      className={`group flex items-center gap-3 px-4 py-3 rounded-xl border transition-all duration-200
        ${purchase.split_type === 'shared'
          ? 'bg-[var(--bg-card)] border-[var(--border)]'
          : 'bg-[var(--bg-card)]/50 border-[var(--border)] border-dashed'
        }`}
    >
      {/* Date */}
      <div className="text-[10px] text-[var(--text-secondary)] w-10 flex-shrink-0 leading-tight">
        {formatDate(purchase.purchase_date)}
      </div>

      {/* Payer + note */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">{purchase.paid_by_name}</span>
          {purchase.split_type === 'personal' ? (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--badge-personal)]/10 text-[var(--badge-personal)] border border-[var(--badge-personal)]/20">
              personal
            </span>
          ) : (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--badge-shared)]/10 text-[var(--badge-shared)] border border-[var(--badge-shared)]/20">
              shared
            </span>
          )}
        </div>
        {purchase.note && (
          <div className="text-xs text-[var(--text-secondary)] truncate mt-0.5">{purchase.note}</div>
        )}
      </div>

      {/* Amount */}
      <div className="text-right flex-shrink-0">
        <div className="font-display text-base">€{purchase.amount.toFixed(2)}</div>
      </div>

      {/* Actions */}
      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <button onClick={() => setEditing(true)}
          className="p-1.5 rounded-lg hover:bg-[var(--bg-secondary)] text-[var(--text-secondary)]">
          <Pencil size={14} />
        </button>
        <button onClick={() => onDelete(purchase.id)}
          className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-[var(--negative)]">
          <Trash2 size={14} />
        </button>
      </div>
    </motion.div>
  );
}
```

- [ ] **Step 2: Create src/components/PurchaseList.jsx**

```jsx
import { motion } from 'framer-motion';
import PurchaseItem from './PurchaseItem';
import { Receipt } from 'lucide-react';

export default function PurchaseList({ purchases, roommates, onUpdate, onDelete, loading }) {
  if (loading) {
    return (
      <div className="space-y-2">
        {[1,2,3].map(i => (
          <div key={i} className="h-14 rounded-xl bg-[var(--bg-card)] border border-[var(--border)] animate-pulse" />
        ))}
      </div>
    );
  }

  if (purchases.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="text-center py-12"
      >
        <Receipt size={32} className="mx-auto mb-3 text-[var(--text-secondary)] opacity-40" />
        <p className="text-sm text-[var(--text-secondary)]">No purchases yet</p>
        <p className="text-xs text-[var(--text-secondary)] mt-1 opacity-60">Add one above!</p>
      </motion.div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-sm font-medium text-[var(--text-secondary)]">History</h2>
        <span className="text-xs text-[var(--text-secondary)]">{purchases.length} items</span>
      </div>

      {purchases.map((p, i) => (
        <motion.div
          key={p.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: Math.min(i * 0.03, 0.5) }}
        >
          <PurchaseItem
            purchase={p}
            roommates={roommates}
            onUpdate={onUpdate}
            onDelete={onDelete}
          />
        </motion.div>
      ))}
    </div>
  );
}
```

---

### Task 10: Frontend — SettleDialog + FooterActions Components

**Files:**
- Create: `src/components/SettleDialog.jsx`
- Create: `src/components/FooterActions.jsx`

- [ ] **Step 1: Create src/components/SettleDialog.jsx**

```jsx
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle } from 'lucide-react';

export default function SettleDialog({ open, onClose, onConfirm, balances }) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 z-40"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed inset-x-4 bottom-8 z-50 max-w-sm mx-auto bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-6 shadow-xl"
          >
            <div className="flex justify-center mb-4">
              <div className="w-12 h-12 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
                <AlertTriangle size={24} className="text-amber-500" />
              </div>
            </div>
            <h3 className="text-center font-display text-lg mb-2">Settle up?</h3>
            <p className="text-center text-sm text-[var(--text-secondary)] mb-4">
              This will clear all shared purchases. Make sure you've paid each other back first!
            </p>
            <div className="flex gap-3">
              <button onClick={onClose}
                className="flex-1 h-11 rounded-xl bg-[var(--bg-secondary)] text-sm font-medium
                           hover:bg-[var(--border)] transition-colors">
                Cancel
              </button>
              <button onClick={onConfirm}
                className="flex-1 h-11 rounded-xl bg-[var(--accent)] text-white text-sm font-medium
                           hover:bg-[var(--accent-hover)] transition-colors active:scale-95">
                Settle up
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
```

- [ ] **Step 2: Create src/components/FooterActions.jsx**

```jsx
import { useState } from 'react';
import { Scale, History } from 'lucide-react';
import SettleDialog from './SettleDialog';

export default function FooterActions({ balances, onSettle, settlements, onShowSettlements }) {
  const [showSettle, setShowSettle] = useState(false);

  return (
    <>
      <div className="flex gap-3 pt-2 pb-6">
        <button
          onClick={() => setShowSettle(true)}
          className="flex-1 h-11 rounded-xl border border-[var(--border)] bg-[var(--bg-card)]
                     text-sm font-medium flex items-center justify-center gap-2
                     hover:border-[var(--accent)] transition-colors active:scale-[0.98]"
        >
          <Scale size={16} />
          Settle up
        </button>
        {settlements?.length > 0 && (
          <button
            onClick={onShowSettlements}
            className="h-11 px-4 rounded-xl border border-[var(--border)] bg-[var(--bg-card)]
                       text-sm text-[var(--text-secondary)] flex items-center gap-2
                       hover:border-[var(--accent)] transition-colors"
          >
            <History size={16} />
            History
          </button>
        )}
      </div>

      <SettleDialog
        open={showSettle}
        onClose={() => setShowSettle(false)}
        onConfirm={() => { onSettle(); setShowSettle(false); }}
        balances={balances}
      />
    </>
  );
}
```

---

### Task 11: Frontend — App Root Component

**Files:**
- Create: `src/App.jsx`

This is the main orchestrator. It manages session state, fetches data from the API, and wires all components together.

- [ ] **Step 1: Create src/App.jsx**

```jsx
import { useState, useEffect, useCallback } from 'react';
import { useTheme } from './hooks/useTheme';
import Header from './components/Header';
import NamePicker from './components/NamePicker';
import PurchaseForm from './components/PurchaseForm';
import BalanceCards from './components/BalanceCards';
import PurchaseList from './components/PurchaseList';
import FooterActions from './components/FooterActions';
import { motion } from 'framer-motion';

const API = '/api';

async function fetchJSON(url, options = {}) {
  const res = await fetch(`${API}${url}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(err.error || 'Request failed');
  }
  return res.json();
}

function Toast({ message, onClose }) {
  useEffect(() => {
    const t = setTimeout(onClose, 2500);
    return () => clearTimeout(t);
  }, [onClose]);
  return (
    <motion.div
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl
                 bg-[var(--bg-card)] border border-[var(--border)] shadow-lg text-sm"
    >
      {message}
    </motion.div>
  );
}

export default function App() {
  const { isDark, toggleTheme } = useTheme();
  const [session, setSession] = useState(null);
  const [roommates, setRoommates] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [balances, setBalances] = useState(null);
  const [settlements, setSettlements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [namePickerReady, setNamePickerReady] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((msg) => setToast(msg), []);
  const hideToast = useCallback(() => setToast(null), []);

  const fetchAll = useCallback(async () => {
    try {
      const [rm, p, b, s] = await Promise.all([
        fetchJSON('/roommates'),
        fetchJSON('/purchases'),
        fetchJSON('/balances'),
        fetchJSON('/settlements'),
      ]);
      setRoommates(rm);
      setPurchases(p);
      setBalances(b);
      setSettlements(s);
    } catch (err) {
      showToast('Could not connect to server');
    } finally {
      setLoading(false);
      setNamePickerReady(true);
    }
  }, [showToast]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Restore session from localStorage
  useEffect(() => {
    if (!namePickerReady || roommates.length === 0) return;
    const saved = localStorage.getItem('wg-session');
    if (saved) {
      const parsed = JSON.parse(saved);
      const match = roommates.find(r => r.id === parsed.id);
      if (match) setSession(match);
    }
  }, [namePickerReady, roommates]);

  const handleSelect = (roommate) => {
    setSession(roommate);
    localStorage.setItem('wg-session', JSON.stringify({ id: roommate.id, name: roommate.name }));
  };

  const handleLogout = () => {
    setSession(null);
    localStorage.removeItem('wg-session');
  };

  const handleRename = async (id, newName) => {
    try {
      const updated = roommates.map(r => r.id === id ? { ...r, name: newName } : r);
      await fetchJSON('/roommates', {
        method: 'PUT',
        body: JSON.stringify({ names: updated.map(r => r.name) }),
      });
      setRoommates(updated);
      if (session?.id === id) {
        setSession({ ...session, name: newName });
        localStorage.setItem('wg-session', JSON.stringify({ id, name: newName }));
      }
      showToast('Name updated');
    } catch (err) {
      showToast('Failed to update name');
    }
  };

  const handleAddPurchase = async (data) => {
    try {
      await fetchJSON('/purchases', { method: 'POST', body: JSON.stringify(data) });
      await fetchAll();
    } catch (err) {
      showToast('Failed to save');
    }
  };

  const handleUpdatePurchase = async (id, data) => {
    try {
      await fetchJSON(`/purchases/${id}`, { method: 'PUT', body: JSON.stringify(data) });
      await fetchAll();
    } catch (err) {
      showToast('Failed to update');
    }
  };

  const handleDeletePurchase = async (id) => {
    try {
      await fetchJSON(`/purchases/${id}`, { method: 'DELETE' });
      await fetchAll();
    } catch (err) {
      showToast('Failed to delete');
    }
  };

  const handleSettle = async () => {
    try {
      await fetchJSON('/settle', { method: 'POST' });
      await fetchAll();
      showToast('Settled up!');
    } catch (err) {
      showToast('Failed to settle');
    }
  };

  if (!session) {
    if (loading || !namePickerReady) {
      return (
        <div className="min-h-screen flex items-center justify-center">
          <div className="w-8 h-8 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin" />
        </div>
      );
    }
    return (
      <NamePicker
        roommates={roommates}
        onSelect={handleSelect}
        onRename={handleRename}
      />
    );
  }

  return (
    <div className="min-h-screen pb-8">
      {toast && <Toast message={toast} onClose={hideToast} />}

      <Header
        isDark={isDark}
        onToggleTheme={toggleTheme}
        sessionName={session.name}
        onLogout={handleLogout}
      />

      <main className="max-w-lg mx-auto px-4 pt-4 space-y-4">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <PurchaseForm
            roommates={roommates}
            sessionId={session.id}
            onSubmit={handleAddPurchase}
          />
        </motion.div>

        <BalanceCards
          balances={balances}
          sessionId={session.id}
          loading={loading}
        />

        <PurchaseList
          purchases={purchases}
          roommates={roommates}
          onUpdate={handleUpdatePurchase}
          onDelete={handleDeletePurchase}
          loading={loading}
        />

        <FooterActions
          balances={balances}
          onSettle={handleSettle}
          settlements={settlements}
        />
      </main>
    </div>
  );
}
```

I realize I used `react-hot-toast` which wasn't in the dependencies — let me fix that. Actually, let me add it to the package.json in Task 1 or handle errors more simply. Let me keep it simple and avoid adding another dependency. I'll use a basic inline approach instead.

Actually, let me reconsider. `react-hot-toast` is a tiny, well-maintained lib and fits the use case. I should add it to the deps in Task 1. But actually, to keep things truly minimal, I can just use a simple state-based toast or even just console-log. Let me simplify and remove the toast dependency entirely — the user said "as few files/dependencies as reasonably possible."

Let me revise the App to not depend on react-hot-toast. I'll use a simple inline toast mechanism.

Let me rewrite Task 11 to be self-contained without react-hot-toast.

---

Actually, let me rethink this more carefully. The user wants minimal deps. Let me use a simple inline toast state instead of a library. Let me fix the plan.

Let me step back and re-examine my plan for completeness:

1. The plan has Tasks 1-11 — good coverage
2. react-hot-toast crept in — remove it, use inline toast state
3. The db.js has `initDb` as async (uses `await import('fs')`) — but that's synchronous code. Actually `fs.mkdirSync` doesn't need import — `fs` is already a built-in module available via `import`. Let me just use `import fs from 'fs'` at the top level.
4. server/index.js needs `import path from 'path'` and `import { fileURLToPath } from 'url'`

Let me fix these issues and simplify.<｜end▁of▁thinking｜>Let me fix a few issues I spotted in the plan before showing it.

<｜｜DSML｜｜tool_calls>
<｜｜DSML｜｜invoke name="Read">
<｜｜DSML｜｜parameter name="file_path" string="true">C:\Users\Ben\Desktop\deepclaud creations\WG-app\docs\superpowers\plans\2026-07-03-wg-groceries.md