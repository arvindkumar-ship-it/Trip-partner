import 'server-only';
import { randomBytes } from 'node:crypto';
import { ApiError, invalid } from './api';
import { endAllSessions, hashToken } from './auth';
import { db } from './db';
import { hashPassword } from './passwords';
import { checkNewPassword } from './team';

const LINK_MINUTES = 30;

/**
 * Creates a one-time link to set a new password. Until email is set up, the
 * link is printed in the server's terminal, where whoever runs the site can
 * copy it. Nothing is printed for an email that has no account.
 */
export async function createResetLink(email: string, origin: string): Promise<void> {
  const user = await db().prepare('SELECT id, email FROM users WHERE email = ?').get<{ id: number; email: string }>(email);
  if (!user) {
    console.log(`\n[password reset] Someone asked to reset the password for ${email}, but no account uses that email.\n`);
    return;
  }
  // Any older unused links for this person stop working.
  await db().prepare('DELETE FROM password_resets WHERE user_id = ? AND used_at IS NULL').run(user.id);
  const token = randomBytes(32).toString('base64url');
  const expires = new Date(Date.now() + LINK_MINUTES * 60_000);
  await db().prepare('INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(hashToken(token), user.id, expires.toISOString());
  const link = `${origin}/admin/reset?token=${token}`;
  console.log(
    `\n[password reset] Reset link for ${user.email} (works once, for ${LINK_MINUTES} minutes):\n[password reset] ${link}\n`,
  );
}

type ResetRow = { user_id: number; expires_at: string; used_at: string | null; email: string };

async function findLink(token: string): Promise<ResetRow | null> {
  if (!token || token.length > 100) return null;
  const row = await db()
    .prepare('SELECT r.user_id, r.expires_at, r.used_at, u.email FROM password_resets r JOIN users u ON u.id = r.user_id WHERE r.token_hash = ?')
    .get<ResetRow>(hashToken(token));
  if (!row || row.used_at || row.expires_at < new Date().toISOString()) return null;
  return row;
}

/** For the reset page: which account the link is for, or null if it cannot be used. */
export async function resetLinkEmail(token: string): Promise<string | null> {
  return (await findLink(token))?.email ?? null;
}

export async function resetPassword(token: string, body: Record<string, unknown>): Promise<void> {
  const link = await findLink(token);
  if (!link) throw new ApiError(410, 'This reset link has expired or was already used. Please ask for a new one.');
  const fields: Record<string, string> = {};
  checkNewPassword(body.password, fields, 'password');
  if (Object.keys(fields).length) throw invalid(fields);
  await db().transaction(async (tx) => {
    // Marking the link used inside the same transaction stops it working twice.
    const used = await tx.prepare("UPDATE password_resets SET used_at = datetime('now') WHERE token_hash = ? AND used_at IS NULL").run(hashToken(token));
    if (used.changes === 0) throw new ApiError(410, 'This reset link was already used. Please ask for a new one.');
    await tx.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(body.password as string), link.user_id);
  });
  // Whoever had this account open elsewhere has to sign in again with the new password.
  await endAllSessions(link.user_id);
}
