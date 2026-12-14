import 'server-only';
import { ApiError, invalid } from './api';
import type { Role, User } from './auth';
import { db } from './db';
import { hashPassword, verifyPassword } from './passwords';

export type Member = { id: number; email: string; name: string; role: Role; createdAt: string };

export async function teamMembers(): Promise<Member[]> {
  // Owner first, then everyone else in the order they joined.
  return db().prepare("SELECT id, email, name, role, created_at AS createdAt FROM users ORDER BY role = 'owner' DESC, id").all<Member>();
}

/** Only the owner can change who is on the team. Everyone else keeps full access to tours, offers and settings. */
function requireOwner(user: User) {
  if (user.role !== 'owner') throw new ApiError(403, 'Only the owner can add or remove team members.');
}

export function checkNewPassword(password: unknown, fields: Record<string, string>, key: string) {
  if (typeof password !== 'string' || password.length < 8) fields[key] = 'Please use at least 8 characters.';
  else if (password.length > 200) fields[key] = 'That password is too long.';
}

export async function addMember(user: User, body: Record<string, unknown>): Promise<Member> {
  requireOwner(user);
  const fields: Record<string, string> = {};
  const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (name.length < 2 || name.length > 60) fields.name = 'Please add their name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) fields.email = 'Please check the email address.';
  else if (await db().prepare('SELECT 1 FROM users WHERE email = ?').get(email)) fields.email = 'Someone on the team already uses this email.';
  checkNewPassword(body.password, fields, 'password');
  if (Object.keys(fields).length) throw invalid(fields);
  const { lastInsertRowid: id } = await db()
    .prepare("INSERT INTO users (email, name, password_hash, role) VALUES (?, ?, ?, 'member')")
    .run(email, name, hashPassword(body.password as string));
  return (await teamMembers()).find((member) => member.id === id)!;
}

export async function removeMember(user: User, id: number) {
  requireOwner(user);
  const target = await db().prepare('SELECT role FROM users WHERE id = ?').get<{ role: Role }>(id);
  if (!target) throw new ApiError(404, 'This person is no longer on the team.');
  if (target.role === 'owner') throw new ApiError(403, 'The owner account cannot be removed.');
  await db().transaction(async (tx) => {
    await tx.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
    await tx.prepare('DELETE FROM password_resets WHERE user_id = ?').run(id);
    await tx.prepare('DELETE FROM users WHERE id = ?').run(id);
  });
}

/** Step one of changing a password: is the current one right? */
export async function checkCurrentPassword(userId: number, current: unknown): Promise<boolean> {
  const row = await db().prepare('SELECT password_hash FROM users WHERE id = ?').get<{ password_hash: string }>(userId);
  return !!row && typeof current === 'string' && current.length > 0 && verifyPassword(current, row.password_hash);
}

/** Step two: the current password is checked again here, so the new one is never set without it. */
export async function changePassword(userId: number, body: Record<string, unknown>) {
  if (!(await checkCurrentPassword(userId, body.current))) throw invalid({ current: 'Your current password is not right.' });
  const fields: Record<string, string> = {};
  checkNewPassword(body.next, fields, 'next');
  if (!fields.next && body.next === body.current) fields.next = 'Please choose a password different from your current one.';
  if (Object.keys(fields).length) throw invalid(fields);
  await db().prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(body.next as string), userId);
}
