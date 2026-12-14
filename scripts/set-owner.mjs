import { randomBytes, scryptSync } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

function dataDir() {
  if (process.env.DATA_DIR) return process.env.DATA_DIR;
  // Read DATA_DIR from .env.local if it is set there.
  if (existsSync('.env.local')) {
    const line = readFileSync('.env.local', 'utf8').split(/\r?\n/).find((l) => /^\s*DATA_DIR\s*=/.test(l));
    const value = line?.split('=').slice(1).join('=').trim();
    if (value) return value;
  }
  return './data';
}

const [, , rawEmail, password] = process.argv;
const email = (rawEmail || '').trim().toLowerCase();

if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || !password) {
  console.error('Usage: node scripts/set-owner.mjs <email> "<password>"');
  process.exit(1);
}
if (password.length < 8) {
  console.error('The password must be at least 8 characters.');
  process.exit(1);
}

const file = join(resolve(dataDir()), 'site.db');
if (!existsSync(file)) {
  console.error(`No database found at ${file}. Start the website once first (npm run dev), then run this again.`);
  process.exit(1);
}

const db = new DatabaseSync(file);
db.exec('PRAGMA busy_timeout = 5000');
const owner = db.prepare("SELECT id, email FROM users WHERE role = 'owner'").get();
if (!owner) {
  console.error('No Owner account was found. Start the website once with the latest code, then run this again.');
  process.exit(1);
}
const clash = db.prepare('SELECT id FROM users WHERE email = ? AND id != ?').get(email, owner.id);
if (clash) {
  console.error(`${email} is already used by another team member. Remove that member in Settings first, or choose another email.`);
  process.exit(1);
}

const salt = randomBytes(16);
const key = scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
const hash = `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;

db.exec('BEGIN IMMEDIATE');
db.prepare('UPDATE users SET email = ?, password_hash = ? WHERE id = ?').run(email, hash, owner.id);
db.prepare('DELETE FROM sessions WHERE user_id = ?').run(owner.id);
db.prepare('DELETE FROM password_resets WHERE user_id = ?').run(owner.id);
db.exec('COMMIT');
db.close();

console.log(`Done. Owner account changed from ${owner.email} to ${email}.`);
console.log('Sign in at /admin with the new email and password.');
