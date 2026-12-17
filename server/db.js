import 'dotenv/config';
import pg from 'pg';
import crypto from 'crypto';

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }, // Supabase pooler requires SSL
});

let initPromise = null;

async function _initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS roommates (
      id SERIAL PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      password_hash TEXT,
      created_at TIMESTAMPTZ DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS purchases (
      id SERIAL PRIMARY KEY,
      amount NUMERIC NOT NULL CHECK (amount > 0),
      paid_by INTEGER NOT NULL REFERENCES roommates(id),
      note TEXT DEFAULT '',
      split_type TEXT NOT NULL CHECK (split_type IN ('shared', 'personal', 'selective', 'delivery')),
      split_with TEXT DEFAULT '[]',
      purchase_date TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT now(),
      deleted INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS settlements (
      id SERIAL PRIMARY KEY,
      settled_at TIMESTAMPTZ DEFAULT now(),
      total_shared NUMERIC NOT NULL,
      summary TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      roommate_id INTEGER NOT NULL REFERENCES roommates(id),
      created_at TIMESTAMPTZ DEFAULT now()
    );
  `);

  const { rows } = await pool.query('SELECT COUNT(*)::int AS c FROM roommates');
  if (rows[0].c === 0) {
    await pool.query('INSERT INTO roommates (name) VALUES ($1), ($2), ($3)', ['Bahaa', 'Diaa', 'Nils']);
    const r = await pool.query('SELECT id, name FROM roommates');
    for (const row of r.rows) {
      const salt = crypto.randomBytes(16).toString('hex');
      const hash = crypto.pbkdf2Sync(row.name.toLowerCase(), salt, 1000, 64, 'sha512').toString('hex');
      await pool.query('UPDATE roommates SET password_hash = $1 WHERE id = $2', [salt + ':' + hash, row.id]);
    }
  }
}

export function initDb() {
  if (!initPromise) initPromise = _initDb();
  return initPromise;
}

export async function verifyPassword(roommateId, password) {
  const { rows } = await pool.query('SELECT password_hash FROM roommates WHERE id = $1', [roommateId]);
  const row = rows[0];
  if (!row || !row.password_hash) return false;
  const [salt, hash] = row.password_hash.split(':');
  return crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex') === hash;
}

export async function updatePassword(roommateId, newPassword) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(newPassword, salt, 1000, 64, 'sha512').toString('hex');
  await pool.query('UPDATE roommates SET password_hash = $1 WHERE id = $2', [salt + ':' + hash, roommateId]);
}

export async function createSession(roommateId) {
  const token = crypto.randomBytes(32).toString('hex');
  await pool.query('INSERT INTO sessions (token, roommate_id) VALUES ($1, $2)', [token, roommateId]);
  return token;
}

export async function validateSession(token) {
  const { rows } = await pool.query(
    `SELECT r.id, r.name FROM sessions s JOIN roommates r ON r.id = s.roommate_id WHERE s.token = $1`,
    [token]
  );
  return rows[0] || null;
}

export async function deleteSession(token) {
  await pool.query('DELETE FROM sessions WHERE token = $1', [token]);
}

export async function deleteAllSessions(roommateId) {
  await pool.query('DELETE FROM sessions WHERE roommate_id = $1', [roommateId]);
}

export async function getRoommates() {
  const { rows } = await pool.query('SELECT id, name FROM roommates ORDER BY id');
  return rows;
}

export async function updateRoommates(names) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM roommates');
    for (const name of names) {
      await client.query('INSERT INTO roommates (name) VALUES ($1)', [name.trim()]);
    }
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
  return getRoommates();
}

export async function createPurchase({ amount, paid_by, note, split_type, split_with, purchase_date }) {
  const { rows } = await pool.query(
    `INSERT INTO purchases (amount, paid_by, note, split_type, split_with, purchase_date)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [amount, paid_by, note || '', split_type, JSON.stringify(split_with || []), purchase_date]
  );
  return rows[0].id;
}

export async function updatePurchase(id, { amount, paid_by, note, split_type, split_with, purchase_date }) {
  await pool.query(
    `UPDATE purchases
     SET amount = $1, paid_by = $2, note = $3, split_type = $4, split_with = $5, purchase_date = $6
     WHERE id = $7 AND deleted = 0`,
    [amount, paid_by, note || '', split_type, JSON.stringify(split_with || []), purchase_date, id]
  );
}

export async function deletePurchase(id) {
  await pool.query('UPDATE purchases SET deleted = 1 WHERE id = $1', [id]);
}

export async function getPurchases() {
  const { rows } = await pool.query(`
    SELECT p.id, p.amount::float8 AS amount, p.paid_by, r.name AS paid_by_name, p.note,
           p.split_type, p.split_with, p.purchase_date, p.created_at
    FROM purchases p
    JOIN roommates r ON r.id = p.paid_by
    WHERE p.deleted = 0
    ORDER BY p.purchase_date DESC, p.created_at DESC
  `);
  return rows;
}

export async function getBalances() {
  const roommates = await getRoommates();
  const roommateCount = roommates.length;

  const netPosition = {};
  const sharedPaid = {};
  for (const r of roommates) { netPosition[r.id] = 0; sharedPaid[r.id] = 0; }

  const { rows: purchases } = await pool.query(
    'SELECT id, amount::float8 AS amount, paid_by, split_type, split_with FROM purchases WHERE deleted = 0'
  );

  for (const p of purchases) {
    const { amount, paid_by, split_type, split_with } = p;
    const sw = JSON.parse(split_with || '[]');

    if (split_type === 'shared') {
      sharedPaid[paid_by] += amount;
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
  }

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

export async function settleUp() {
  const balances = await getBalances();
  const totalShared = balances.total_shared_spent;
  const summary = JSON.stringify(balances.per_person);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("UPDATE purchases SET deleted = 1 WHERE split_type IN ('shared', 'selective', 'delivery') AND deleted = 0");
    await client.query('INSERT INTO settlements (total_shared, summary) VALUES ($1, $2)', [totalShared, summary]);
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

export async function getSettlements() {
  const { rows } = await pool.query(
    'SELECT id, settled_at, total_shared::float8 AS total_shared, summary FROM settlements ORDER BY settled_at DESC'
  );
  return rows;
}

export async function getMonthlySummary() {
  const { rows } = await pool.query(`
    SELECT substring(p.purchase_date from 1 for 7) AS month,
           r.name,
           SUM(CASE WHEN p.split_type = 'shared' THEN p.amount ELSE 0 END)::float8 AS shared_amount,
           SUM(CASE WHEN p.split_type = 'personal' THEN p.amount ELSE 0 END)::float8 AS personal_amount
    FROM purchases p
    JOIN roommates r ON r.id = p.paid_by
    WHERE p.deleted = 0
    GROUP BY month, r.name
    ORDER BY month DESC, r.name
  `);
  return rows;
}

export async function getSuggestions(query) {
  if (!query || query.trim().length === 0) return [];
  const pattern = `%${query.trim()}%`;
  const { rows } = await pool.query(`
    SELECT note FROM purchases
    WHERE note != '' AND note LIKE $1 AND deleted = 0
    GROUP BY note
    ORDER BY MAX(created_at) DESC
    LIMIT 8
  `, [pattern]);
  return rows.map(r => r.note);
}
