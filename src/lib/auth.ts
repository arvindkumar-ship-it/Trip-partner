import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { db } from './db';
import { verifyPassword } from './passwords';

export const SESSION_COOKIE = 'nf_session';
const SESSION_DAYS = 30;

export type Role = 'owner' | 'member';
export type User = { id: number; email: string; name: string; role: Role };

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export async function createSession(userId: number) {
  const token = randomBytes(32).toString('base64url');
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db()
    .prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
    .run(hashToken(token), userId, expires.toISOString());
  // Clear out sessions that have expired, so the table never grows without bound.
  await db().prepare('DELETE FROM sessions WHERE expires_at < ?').run(new Date().toISOString());
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && !process.env.ALLOW_HTTP_COOKIES,
    path: '/',
    expires,
  });
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await db().prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
  store.delete(SESSION_COOKIE);
}

/** Signs a person out on every other phone and computer, keeping this browser signed in. */
export async function endOtherSessions(userId: number) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  await db()
    .prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?')
    .run(userId, token ? hashToken(token) : '');
}

export async function endAllSessions(userId: number) {
  await db().prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
}

export async function currentUser(): Promise<User | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const row = await db()
    .prepare(
      `SELECT u.id, u.email, u.name, u.role FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .get<User>(hashToken(token), new Date().toISOString());
  return row ?? null;
}

/* ---------------------------------------------------------------------------
 * Throttling: five wrong passwords for one address, or twenty from one
 * network, pauses further tries for fifteen minutes. The same counter guards
 * sign-in and the "current password" check in Settings. Kept in the database,
 * so it holds even when the site runs on many short-lived servers.
 * ------------------------------------------------------------------------- */

const WINDOW_MS = 15 * 60_000;

export async function clientIp(): Promise<string> {
  const list = await headers();
  return list.get('x-forwarded-for')?.split(',')[0]?.trim() || list.get('x-real-ip') || 'local';
}

/** How many times `key` happened in the last `windowMs`, and when the oldest of those was. */
export async function recentEvents(key: string, windowMs: number): Promise<{ count: number; oldest: number }> {
  const since = Date.now() - windowMs;
  const row = await db().prepare('SELECT COUNT(*) AS count, MIN(at) AS oldest FROM rate_events WHERE key = ? AND at > ?').get<{ count: number; oldest: number | null }>(key, since);
  return { count: row?.count ?? 0, oldest: row?.oldest ?? Date.now() };
}

export async function recordEvent(...keys: string[]) {
  const now = Date.now();
  for (const key of keys) await db().prepare('INSERT INTO rate_events (key, at) VALUES (?, ?)').run(key, now);
  // Old entries are no use to any limit; keep the table small.
  if (Math.random() < 0.05) await db().prepare('DELETE FROM rate_events WHERE at < ?').run(now - 24 * 3_600_000);
}

export async function clearEvents(key: string) {
  await db().prepare('DELETE FROM rate_events WHERE key = ?').run(key);
}

export async function loginLockedFor(email: string, ip: string): Promise<number> {
  const [byEmail, byIp] = await Promise.all([recentEvents(`login:e:${email}`, WINDOW_MS), recentEvents(`login:i:${ip}`, WINDOW_MS)]);
  if (byEmail.count >= 5) return Math.max(1, Math.ceil((byEmail.oldest + WINDOW_MS - Date.now()) / 60_000));
  if (byIp.count >= 20) return Math.max(1, Math.ceil((byIp.oldest + WINDOW_MS - Date.now()) / 60_000));
  return 0;
}

export async function recordLoginFailure(email: string, ip: string) {
  await recordEvent(`login:e:${email}`, `login:i:${ip}`);
}

export async function clearLoginFailures(email: string) {
  await clearEvents(`login:e:${email}`);
}

export async function checkCredentials(email: string, password: string): Promise<User | null> {
  const row = await db().prepare('SELECT id, email, name, role, password_hash FROM users WHERE email = ?').get<User & { password_hash: string }>(email);
  if (!row) {
    // Spend the same time as a real check so response time does not reveal which emails exist.
    verifyPassword(password, 'scrypt$AAAAAAAAAAAAAAAAAAAAAA==$' + 'A'.repeat(86) + '==');
    return null;
  }
  if (!verifyPassword(password, row.password_hash)) return null;
  return { id: row.id, email: row.email, name: row.name, role: row.role };
}
