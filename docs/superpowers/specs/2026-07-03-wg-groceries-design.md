# WG Groceries — Design Spec

## Overview

A lightweight web app for 3 flatmates (Bahaa, Diaa, Nils) to track shared grocery costs. Single-page React app backed by SQLite, designed for kitchen-phone use: log a purchase in under 10 seconds, see who owes what at a glance.

---

## Tech Stack

| Layer | Choice |
|-------|--------|
| Frontend | React 18 + Vite + Tailwind CSS 3 |
| Backend | Node.js + Express |
| Database | SQLite via `better-sqlite3` |
| Package Manager | pnpm |
| Motion | Framer Motion (staggered reveals, micro-interactions) |
| Icons | Lucide React |
| Smooth Scroll | Lenis |

---

## Data Model

### SQLite Tables

**roommates**
| Column | Type | Notes |
|--------|------|-------|
| id | INTEGER PK | auto-increment |
| name | TEXT UNIQUE | editable |
| created_at | TEXT | ISO 8601 |

**purchases**
| Column | Type | Notes |
|--------|------|-------|
| id | INTEGER PK | auto-increment |
| amount | REAL NOT NULL | in EUR |
| paid_by | INTEGER FK | references roommates(id) |
| note | TEXT | optional, free text |
| split_type | TEXT | `'shared'` or `'personal'` |
| purchase_date | TEXT | ISO date, auto-filled to today |
| created_at | TEXT | ISO 8601 |
| deleted | INTEGER DEFAULT 0 | soft delete for settle-up archiving |

**settlements**
| Column | Type | Notes |
|--------|------|-------|
| id | INTEGER PK | auto-increment |
| settled_at | TEXT | ISO 8601 |
| total_shared | REAL | total shared pool at settlement time |
| summary | TEXT | JSON blob: per-person totals |

---

## API Routes

### Roommates
- `GET /api/roommates` — list all roommate names
- `PUT /api/roommates` — bulk update names `{ names: ["Bahaa","Diaa","Nils"] }`

### Purchases
- `GET /api/purchases` — list all non-deleted purchases, newest first, with roommate names joined
- `POST /api/purchases` — create purchase `{ amount, paid_by, note?, split_type, purchase_date }`
- `PUT /api/purchases/:id` — edit purchase
- `DELETE /api/purchases/:id` — soft-delete purchase (marks `deleted = 1`)

### Balances (computed server-side)
- `GET /api/balances` — returns:
  - Per-person: `{ name, total_paid_shared, fair_share, net_balance }`
  - `total_shared_spent` — sum of all shared purchases
  - Personal purchases excluded from all shared math

### Settlements
- `POST /api/settle` — soft-deletes all shared purchases, archives summary to settlements table
- `GET /api/settlements` — list past settlements

### Monthly Summary
- `GET /api/monthly-summary` — returns per-roommate, per-month totals for shared purchases

---

## Component Tree

```
App
├── NamePicker          — Session-level name selector (modal on first load or when no session)
├── Header              — Title "WG Groceries" + dark mode slide-toggle
├── PurchaseForm        — Compact inline form: amount input, note, shared/personal toggle, date, submit
├── BalanceCards        — 3 cards in a flex row: name, paid, share, net ±€ (color-coded)
├── PurchaseList        — Scrollable, newest first. Each item shows date, payer, amount, note, split badge. Tap to edit, swipe/x to delete.
│   └── PurchaseItem    — Individual purchase row with inline edit mode
├── FooterActions       — "Settle Up" button + confirmation dialog + settlement history toggle
└── SettleDialog        — Confirmation modal before settling
```

---

## UI / UX Design

### Aesthetic Direction: Warm Kitchen Noticeboard
- **Background:** Cream-warm base (`#faf6f0`) in light mode, warm charcoal (`#1a1a1a`) in dark
- **Accent:** Sharp terracotta or rust (`#c76b4a`) — warm, grounded, not sterile
- **Typography:** Display font — **DM Serif Display** (warm, characterful). Body — **Outfit** (clean, modern)
- **Cards:** Slightly rounded (8px), subtle shadow, generous padding
- **Touch:** Large tap targets (min 44px), amount input auto-opens numeric keyboard on mobile

### Dark Mode
- Slide-toggle in header (pill with sliding circle, sun/moon icons)
- Default to dark, respect `prefers-color-scheme`, persist in `localStorage`
- Warm charcoal background, cream text, same accent color

### Animations
- Staggered fade-in on page load for balance cards and purchase list
- Slide-down for new purchase confirmation
- Hover scale on interactive cards
- Smooth scroll via Lenis

### Responsive Breakpoints
- **Mobile-first:** Single column, stack balance cards vertically
- **Tablet+:** Balance cards in 3-column row, form and list full width

---

## Project Structure

```
wg-app/
├── server/
│   ├── index.js       — Express server + API routes
│   └── db.js           — SQLite schema + query functions
├── src/
│   ├── App.jsx         — Root component, routing, session state
│   ├── main.jsx        — Vite entry point
│   ├── index.css       — Tailwind directives + CSS variables
│   ├── components/
│   │   ├── NamePicker.jsx
│   │   ├── Header.jsx
│   │   ├── ThemeToggle.jsx
│   │   ├── PurchaseForm.jsx
│   │   ├── BalanceCards.jsx
│   │   ├── PurchaseList.jsx
│   │   ├── PurchaseItem.jsx
│   │   ├── SettleDialog.jsx
│   │   └── FooterActions.jsx
│   └── hooks/
│       └── useTheme.js — dark mode logic
├── index.html
├── package.json
├── vite.config.js
├── tailwind.config.js
├── postcss.config.js
└── start.sh
```

---

## Error Handling

- API returns `{ error: "message" }` with appropriate HTTP status codes
- Frontend shows inline error toasts (auto-dismiss after 3s)
- Network error state shown in purchase list if fetch fails
- Form validation: amount required + positive number, note optional, date fallback to today

## Edge Cases

- **Empty state:** No purchases yet → show "No purchases logged" with a friendly prompt
- **All personal:** Balances all show €0 — no divided-by-zero issues
- **Rename roommate:** Past purchases update their `paid_by` FK reference — the name in purchase history reflects the renamed person
- **Concurrent access:** SQLite handles via `better-sqlite3` synchronous writes; Express is single-threaded per request so no race conditions on in-memory state
