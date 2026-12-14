/**
 * Changes the Owner account's email and password, keeping every tour, photo,
 * offer, enquiry and team member as they are.
 *
 *   node scripts/set-owner.mjs admin@demo.com "Your-Strong-Password"
 *
 * Run it from the project folder. It uses the same database as the website:
 * Turso when TURSO_DATABASE_URL is set (in the shell or in .env.local),
 * otherwise the local file DATA_DIR/site.db. The Owner is signed out
 * everywhere and signs in again with the new details.
 */
import { randomBytes, scryptSync } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createClient } from '@libsql/client';

/** Values from .env.local, without overriding anything already set in the shell. */
function loadEnvLocal() {
  if (!existsSync('.env.local')) return;
  for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (!match || process.env[match[1]] !== undefined) continue;
    process.env[match[1]] = match[2].replace(/^["']|["']$/g, '');
  }
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

loadEnvLocal();

const [, , rawEmail, password] = process.argv;
const email = (rawEmail || '').trim().toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || !password) fail('Usage: node scripts/set-owner.mjs <email> "<password>"');
if (password.length < 8) fail('The password must be at least 8 characters.');

let client;
if (process.env.TURSO_DATABASE_URL) {
  client = createClient({ url: process.env.TURSO_DATABASE_URL, authToken: process.env.TURSO_AUTH_TOKEN, intMode: 'number' });
} else {
  const file = join(resolve(process.env.DATA_DIR || './data'), 'site.db');
  if (!existsSync(file)) fail(`No database found at ${file}. Start the website once first (npm run dev), then run this again.`);
  client = createClient({ url: `file:${file}`, intMode: 'number' });
}

try {
  const owner = (await client.execute("SELECT id, email FROM users WHERE role = 'owner'")).rows[0];
  if (!owner) fail('No Owner account was found. Open the website once with the latest code, then run this again.');
  const clash = (await client.execute({ sql: 'SELECT id FROM users WHERE email = ? AND id != ?', args: [email, owner.id] })).rows[0];
  if (clash) fail(`${email} is already used by another team member. Remove that member in Settings first, or choose another email.`);

  const salt = randomBytes(16);
  const key = scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  const hash = `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;

  await client.batch(
    [
      { sql: 'UPDATE users SET email = ?, password_hash = ? WHERE id = ?', args: [email, hash, owner.id] },
      { sql: 'DELETE FROM sessions WHERE user_id = ?', args: [owner.id] },
      { sql: 'DELETE FROM password_resets WHERE user_id = ?', args: [owner.id] },
    ],
    'write',
  );
  console.log(`Done. Owner account changed from ${owner.email} to ${email}.`);
  console.log('Sign in at /admin with the new email and password.');
} finally {
  client.close();
}
