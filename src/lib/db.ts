import 'server-only';
import { Database } from './sqlite';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { seedIfEmpty } from './seed';

/**
 * One SQLite file holds everything: tours, photos (metadata only; files live in
 * DATA_DIR/uploads), offers, enquiries, accounts and site settings. WAL mode lets
 * the public site read while the team saves.
 */

export const DATA_DIR = resolve(process.env.DATA_DIR || './data');
export const UPLOAD_DIR = join(DATA_DIR, 'uploads');

const MIGRATIONS: string[] = [
  `
  CREATE TABLE users (
    id INTEGER PRIMARY KEY,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    expires_at TEXT NOT NULL
  );
  CREATE TABLE tours (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    destination TEXT NOT NULL,
    duration_days INTEGER NOT NULL,
    price INTEGER NOT NULL,
    summary TEXT NOT NULL,
    description TEXT NOT NULL,
    is_published INTEGER NOT NULL DEFAULT 1,
    is_featured INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    deleted_at TEXT
  );
  CREATE TABLE tour_dates (
    id INTEGER PRIMARY KEY,
    tour_id INTEGER NOT NULL REFERENCES tours(id) ON DELETE CASCADE,
    start_date TEXT NOT NULL,
    UNIQUE (tour_id, start_date)
  );
  CREATE TABLE photos (
    id TEXT PRIMARY KEY,
    tour_id INTEGER REFERENCES tours(id) ON DELETE SET NULL,
    position INTEGER NOT NULL DEFAULT 0,
    width INTEGER NOT NULL,
    height INTEGER NOT NULL,
    alt TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX photos_tour ON photos(tour_id, position);
  CREATE TABLE offers (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    highlight TEXT NOT NULL,
    details TEXT NOT NULL,
    terms TEXT NOT NULL DEFAULT '',
    valid_from TEXT NOT NULL,
    valid_until TEXT NOT NULL,
    tour_id INTEGER REFERENCES tours(id) ON DELETE SET NULL,
    is_published INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    deleted_at TEXT
  );
  CREATE TABLE enquiries (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT NOT NULL DEFAULT '',
    tour_id INTEGER REFERENCES tours(id) ON DELETE SET NULL,
    tour_title TEXT NOT NULL DEFAULT '',
    travel_month TEXT NOT NULL DEFAULT '',
    travellers INTEGER,
    message TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'new',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    deleted_at TEXT
  );
  CREATE TABLE settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  `,
  // 2: one owner account that only it can manage the team from, and password reset links.
  `
  ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'member';
  UPDATE users SET role = 'owner' WHERE id = (SELECT MIN(id) FROM users);
  CREATE TABLE password_resets (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    expires_at TEXT NOT NULL,
    used_at TEXT
  );
  `,
];

function open() {
  mkdirSync(UPLOAD_DIR, { recursive: true });
  const db = new Database(join(DATA_DIR, 'site.db'));
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA synchronous = NORMAL;');
  const version = Number(db.pragma('user_version'));
  for (let i = version; i < MIGRATIONS.length; i++) {
    db.transaction(() => {
      db.exec(MIGRATIONS[i]!);
      db.exec(`PRAGMA user_version = ${i + 1}`);
    })();
  }
  seedIfEmpty(db);
  return db;
}

const globalForDb = globalThis as unknown as { __siteDb?: Database };

export function db(): Database {
  if (!globalForDb.__siteDb) globalForDb.__siteDb = open();
  return globalForDb.__siteDb;
}
