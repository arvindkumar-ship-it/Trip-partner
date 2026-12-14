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
  db()
    .prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
    .run(hashToken(token), userId, expires.toISOString());
  // Clear out sessions that have expired, so the table never grows without bound.
  db().prepare('DELETE FROM sessions WHERE expires_at < ?').run(new Date().toISOString());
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
  if (token) db().prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
  store.delete(SESSION_COOKIE);
}

/** Signs a person out on every other phone and computer, keeping this browser signed in. */
export async function endOtherSessions(userId: number) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  db()
    .prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?')
    .run(userId, token ? hashToken(token) : '');
}

export function endAllSessions(userId: number) {
  db().prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
}

export async function currentUser(): Promise<User | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const row = db()
    .prepare(
      `SELECT u.id, u.email, u.name, u.role FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .get(hashToken(token), new Date().toISOString()) as User | undefined;
  return row ?? null;
}

/* ---------------------------------------------------------------------------
 * Throttling: five wrong passwords for one address, or twenty from one
 * network, pauses further tries for fifteen minutes. The same counter guards
 * sign-in and the "current password" check in Settings.
 * ------------------------------------------------------------------------- */

const WINDOW_MS = 15 * 60_000;
const failures = new Map<string, number[]>();

function recent(key: string) {
  const now = Date.now();
  const list = (failures.get(key) ?? []).filter((at) => now - at < WINDOW_MS);
  failures.set(key, list);
  return list;
}

export async function clientIp(): Promise<string> {
  const list = await headers();
  return list.get('x-forwarded-for')?.split(',')[0]?.trim() || list.get('x-real-ip') || 'local';
}

export function loginLockedFor(email: string, ip: string): number {
  const byEmail = recent(`e:${email}`);
  const byIp = recent(`i:${ip}`);
  if (byEmail.length >= 5) return Math.ceil((byEmail[0]! + WINDOW_MS - Date.now()) / 60_000);
  if (byIp.length >= 20) return Math.ceil((byIp[0]! + WINDOW_MS - Date.now()) / 60_000);
  return 0;
}

export function recordLoginFailure(email: string, ip: string) {
  recent(`e:${email}`).push(Date.now());
  recent(`i:${ip}`).push(Date.now());
}

export function clearLoginFailures(email: string) {
  failures.delete(`e:${email}`);
}

export function checkCredentials(email: string, password: string): User | null {
  const row = db().prepare('SELECT id, email, name, role, password_hash FROM users WHERE email = ?').get(email) as
    | (User & { password_hash: string })
    | undefined;
  if (!row) {
    // Spend the same time as a real check so response time does not reveal which emails exist.
    verifyPassword(password, 'scrypt$AAAAAAAAAAAAAAAAAAAAAA==$' + 'A'.repeat(86) + '==');
    return null;
  }
  if (!verifyPassword(password, row.password_hash)) return null;
  return { id: row.id, email: row.email, name: row.name, role: row.role };
}
