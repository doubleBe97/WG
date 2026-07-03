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
