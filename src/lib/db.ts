import 'server-only';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { seedIfEmpty } from './seed';
import { Database } from './sqlite';

/**
 * Where the data lives:
 * - TURSO_DATABASE_URL set (production on Vercel): a Turso database over HTTPS.
 * - Otherwise (a laptop or a server with a disk): the SQLite file DATA_DIR/site.db.
 *
 * Photos live in Vercel Blob when BLOB_READ_WRITE_TOKEN is set, otherwise in
 * DATA_DIR/uploads. See storage.ts.
 */

export const DATA_DIR = resolve(process.env.DATA_DIR || './data');
export const UPLOAD_DIR = join(DATA_DIR, 'uploads');
export const USES_TURSO = !!process.env.TURSO_DATABASE_URL;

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
  // 3: photos can live in cloud storage; sign-in and form limits are kept in
  // the database so they hold across serverless instances.
  `
  ALTER TABLE photos ADD COLUMN base TEXT NOT NULL DEFAULT '';
  CREATE TABLE rate_events (
    key TEXT NOT NULL,
    at INTEGER NOT NULL
  );
  CREATE INDEX rate_events_key ON rate_events(key, at);
  `,
];

async function migrate(raw: ReturnType<typeof Database.open>) {
  if (!USES_TURSO) {
    await raw.execute('PRAGMA journal_mode = WAL').catch(() => undefined);
    await raw.execute('PRAGMA busy_timeout = 5000').catch(() => undefined);
  }
  await raw.execute('CREATE TABLE IF NOT EXISTS schema_version (version INTEGER NOT NULL)');
  const existing = await raw.execute('SELECT version FROM schema_version');
  if (existing.rows.length === 0) {
    // Databases made before this table existed kept their version in PRAGMA user_version.
    let legacy = 0;
    try {
      legacy = Number((await raw.execute('PRAGMA user_version')).rows[0]?.[0] ?? 0);
    } catch {
      legacy = 0;
    }
    await raw.execute({ sql: 'INSERT INTO schema_version (version) SELECT ? WHERE NOT EXISTS (SELECT 1 FROM schema_version)', args: [legacy] });
  }
  for (let i = 0; i < MIGRATIONS.length; i++) {
    const tx = await raw.transaction('write');
    try {
      // Re-read inside the transaction: two servers starting at once run each step only once.
      const current = Number((await tx.execute('SELECT version FROM schema_version')).rows[0]?.[0] ?? 0);
      if (current > i) {
        await tx.rollback();
        continue;
      }
      await tx.executeMultiple(MIGRATIONS[i]!);
      await tx.execute({ sql: 'UPDATE schema_version SET version = ?', args: [i + 1] });
      await tx.commit();
    } catch (error) {
      await tx.rollback().catch(() => undefined);
      throw error;
    } finally {
      tx.close();
    }
  }
}

function open(): Database {
  let raw;
  if (USES_TURSO) {
    raw = Database.open(process.env.TURSO_DATABASE_URL!, process.env.TURSO_AUTH_TOKEN);
  } else {
    mkdirSync(UPLOAD_DIR, { recursive: true });
    raw = Database.open(`file:${join(DATA_DIR, 'site.db')}`);
  }
  const setup = (async () => {
    await migrate(raw);
    await seedIfEmpty(new Database(raw));
  })();
  // If setup fails (for example the database is unreachable), try again on the next request.
  setup.catch(() => {
    globalForDb.__siteDb = undefined;
  });
  return new Database(raw, setup);
}

const globalForDb = globalThis as unknown as { __siteDb?: Database };

export function db(): Database {
  if (!globalForDb.__siteDb) globalForDb.__siteDb = open();
  return globalForDb.__siteDb;
}
