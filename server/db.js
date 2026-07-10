import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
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
      password_hash TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS purchases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      amount REAL NOT NULL CHECK(amount > 0),
      paid_by INTEGER NOT NULL REFERENCES roommates(id),
      note TEXT DEFAULT '',
      split_type TEXT NOT NULL CHECK(split_type IN ('shared', 'personal', 'selective', 'delivery')),
      split_with TEXT DEFAULT '[]',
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

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      roommate_id INTEGER NOT NULL REFERENCES roommates(id),
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);

  // Add password_hash column if running against old DB
  const colInfo = db.prepare("PRAGMA table_info('roommates')").all();
  if (!colInfo.find(c => c.name === 'password_hash')) {
    db.exec("ALTER TABLE roommates ADD COLUMN password_hash TEXT");
  }

  // Add split_with column + updated CHECK constraint if running against old DB
  const purchCols = db.prepare("PRAGMA table_info('purchases')").all();
  if (!purchCols.find(c => c.name === 'split_with')) {
    db.exec(`
      CREATE TABLE purchases_v2 (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        amount REAL NOT NULL CHECK(amount > 0),
        paid_by INTEGER NOT NULL REFERENCES roommates(id),
        note TEXT DEFAULT '',
        split_type TEXT NOT NULL CHECK(split_type IN ('shared', 'personal', 'selective', 'delivery')),
        split_with TEXT DEFAULT '[]',
        purchase_date TEXT NOT NULL,
        created_at TEXT DEFAULT (datetime('now')),
        deleted INTEGER DEFAULT 0
      );
      INSERT INTO purchases_v2 SELECT id, amount, paid_by, note, split_type, '[]', purchase_date, created_at, deleted FROM purchases;
      DROP TABLE purchases;
      ALTER TABLE purchases_v2 RENAME TO purchases;
    `);
  }

  // Seed default roommates if empty
  const count = db.prepare('SELECT COUNT(*) as c FROM roommates').get();
  if (count.c === 0) {
    const insert = db.prepare('INSERT INTO roommates (name) VALUES (?)');
    insert.run('Bahaa');
    insert.run('Diaa');
    insert.run('Nils');
  }

  // Set default passwords if none set yet
  const pwCount = db.prepare('SELECT COUNT(*) as c FROM roommates WHERE password_hash IS NOT NULL').get();
  if (pwCount.c === 0) {
    const rows = db.prepare('SELECT id, name FROM roommates').all();
    const update = db.prepare('UPDATE roommates SET password_hash = ? WHERE id = ?');
    for (const r of rows) {
      const salt = crypto.randomBytes(16).toString('hex');
      const hash = crypto.pbkdf2Sync(r.name.toLowerCase(), salt, 1000, 64, 'sha512').toString('hex');
      update.run(salt + ':' + hash, r.id);
    }
  }

  return db;
}

export function verifyPassword(roommateId, password) {
  const row = db.prepare('SELECT password_hash FROM roommates WHERE id = ?').get(roommateId);
  if (!row || !row.password_hash) return false;
  const [salt, hash] = row.password_hash.split(':');
  const verify = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return hash === verify;
}

export function updatePassword(roommateId, newPassword) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(newPassword, salt, 1000, 64, 'sha512').toString('hex');
  db.prepare('UPDATE roommates SET password_hash = ? WHERE id = ?').run(salt + ':' + hash, roommateId);
}

export function createSession(roommateId) {
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions (token, roommate_id) VALUES (?, ?)').run(token, roommateId);
  return token;
}

export function validateSession(token) {
  return db.prepare(`
    SELECT r.id, r.name FROM sessions s
    JOIN roommates r ON r.id = s.roommate_id
    WHERE s.token = ?
  `).get(token) || null;
}

export function deleteSession(token) {
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

export function deleteAllSessions(roommateId) {
  db.prepare('DELETE FROM sessions WHERE roommate_id = ?').run(roommateId);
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

export function createPurchase({ amount, paid_by, note, split_type, split_with, purchase_date }) {
  const stmt = db.prepare(`
    INSERT INTO purchases (amount, paid_by, note, split_type, split_with, purchase_date)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const result = stmt.run(amount, paid_by, note || '', split_type, JSON.stringify(split_with || []), purchase_date);
  return result.lastInsertRowid;
}

export function updatePurchase(id, { amount, paid_by, note, split_type, split_with, purchase_date }) {
  db.prepare(`
    UPDATE purchases
    SET amount = ?, paid_by = ?, note = ?, split_type = ?, split_with = ?, purchase_date = ?
    WHERE id = ? AND deleted = 0
  `).run(amount, paid_by, note || '', split_type, JSON.stringify(split_with || []), purchase_date, id);
}

export function deletePurchase(id) {
  db.prepare('UPDATE purchases SET deleted = 1 WHERE id = ?').run(id);
}

export function getPurchases() {
  return db.prepare(`
    SELECT p.id, p.amount, p.paid_by, r.name AS paid_by_name, p.note,
           p.split_type, p.split_with, p.purchase_date, p.created_at
    FROM purchases p
    JOIN roommates r ON r.id = p.paid_by
    WHERE p.deleted = 0
    ORDER BY p.purchase_date DESC, p.created_at DESC
  `).all();
}

export function getBalances() {
  const roommates = getRoommates();
  const roommateCount = roommates.length;

  // netPosition[person_id]: total balance effect (positive = owed money)
  // sharedPaid[person_id]: total shared purchases paid by this person
  const netPosition = {};
  const sharedPaid = {};
  for (const r of roommates) { netPosition[r.id] = 0; sharedPaid[r.id] = 0; }

  const purchases = db.prepare(`SELECT * FROM purchases WHERE deleted = 0`).all();

  for (const p of purchases) {
    const { amount, paid_by, split_type, split_with } = p;
    const sw = JSON.parse(split_with || '[]');

    if (split_type === 'shared') {
      sharedPaid[paid_by] += amount;
      // Each person owes fair share — tracked via fairShare below
    } else if (split_type === 'selective') {
      const share = amount / (1 + sw.length);
      netPosition[paid_by] += amount - share;
      for (const id of sw) {
        if (netPosition[id] !== undefined) netPosition[id] -= share;
      }
    } else if (split_type === 'delivery') {
      netPosition[paid_by] += amount;
      for (const id of sw) {
        if (netPosition[id] !== undefined) netPosition[id] -= amount / sw.length;
      }
    }
    // 'personal' — no effect on balances
  }

  // Shared purchases fair share
  const sharedTotal = purchases
    .filter(p => p.split_type === 'shared')
    .reduce((sum, p) => sum + p.amount, 0);
  const fairShare = sharedTotal / roommateCount;

  const perPerson = roommates.map(r => {
    const balance = Math.round((sharedPaid[r.id] + netPosition[r.id] - fairShare) * 100) / 100;
    return {
      id: r.id,
      name: r.name,
      total_paid_shared: Math.round(sharedPaid[r.id] * 100) / 100,
      fair_share: Math.round(fairShare * 100) / 100,
      net_balance: balance,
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
    // Soft-delete all non-personal purchases
    db.prepare("UPDATE purchases SET deleted = 1 WHERE split_type IN ('shared', 'selective', 'delivery') AND deleted = 0").run();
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

export function getSuggestions(query) {
  if (!query || query.trim().length === 0) return [];
  const pattern = `%${query.trim()}%`;
  return db.prepare(`
    SELECT note FROM purchases
    WHERE note != '' AND note LIKE ? AND deleted = 0
    GROUP BY note
    ORDER BY MAX(created_at) DESC
    LIMIT 8
  `).all(pattern).map(r => r.note);
}
