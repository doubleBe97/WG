// One-off: copy the local SQLite data (data/wg.db) into Supabase Postgres.
// Requires DATABASE_URL in the environment (or a .env file).
// Run with: npm run migrate
import 'dotenv/config';
import { DatabaseSync } from 'node:sqlite';
import pg from 'pg';
import { fileURLToPath } from 'url';
import path from 'path';

const { Pool } = pg;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sqlite = new DatabaseSync(path.join(__dirname, '..', 'data', 'wg.db'), { readOnly: true });

const roommates = sqlite.prepare('SELECT id, name, password_hash FROM roommates').all();
const purchases = sqlite.prepare('SELECT id, amount, paid_by, note, split_type, split_with, purchase_date, created_at, deleted FROM purchases').all();
const settlements = sqlite.prepare('SELECT id, settled_at, total_shared, summary FROM settlements').all();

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

for (const r of roommates) {
  await pool.query(
    `INSERT INTO roommates (id, name, password_hash) VALUES ($1, $2, $3)
     ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash`,
    [r.id, r.name, r.password_hash]
  );
}

for (const p of purchases) {
  await pool.query(
    `INSERT INTO purchases (id, amount, paid_by, note, split_type, split_with, purchase_date, created_at, deleted)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (id) DO UPDATE SET amount = EXCLUDED.amount, paid_by = EXCLUDED.paid_by, note = EXCLUDED.note,
       split_type = EXCLUDED.split_type, split_with = EXCLUDED.split_with, purchase_date = EXCLUDED.purchase_date,
       created_at = EXCLUDED.created_at, deleted = EXCLUDED.deleted`,
    [p.id, p.amount, p.paid_by, p.note, p.split_type, p.split_with, p.purchase_date, p.created_at, p.deleted]
  );
}

for (const s of settlements) {
  await pool.query(
    `INSERT INTO settlements (id, settled_at, total_shared, summary) VALUES ($1, $2, $3, $4)
     ON CONFLICT (id) DO UPDATE SET settled_at = EXCLUDED.settled_at, total_shared = EXCLUDED.total_shared, summary = EXCLUDED.summary`,
    [s.id, s.settled_at, s.total_shared, s.summary]
  );
}

// Advance sequences past the imported ids so new rows don't collide.
await pool.query(`SELECT setval(pg_get_serial_sequence('roommates', 'id'), (SELECT COALESCE(MAX(id), 1) FROM roommates))`);
await pool.query(`SELECT setval(pg_get_serial_sequence('purchases', 'id'), (SELECT COALESCE(MAX(id), 1) FROM purchases))`);
await pool.query(`SELECT setval(pg_get_serial_sequence('settlements', 'id'), (SELECT COALESCE(MAX(id), 1) FROM settlements))`);

console.log(`Migrated ${roommates.length} roommates, ${purchases.length} purchases, ${settlements.length} settlements.`);
await pool.end();
sqlite.close();
