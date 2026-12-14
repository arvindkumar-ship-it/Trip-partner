import { ApiError, publicRoute, readJson } from '@/lib/api';
import { clientIp } from '@/lib/auth';
import { createResetLink } from '@/lib/password-reset';

/** At most 5 reset requests an hour from one network. */
const recent = new Map<string, number[]>();

export const POST = publicRoute(async (request) => {
  const body = await readJson(request);
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new ApiError(422, 'Please enter the email you sign in with.', { email: 'Please enter the email you sign in with.' });

  const ip = await clientIp();
  const now = Date.now();
  const list = (recent.get(ip) ?? []).filter((at) => now - at < 3_600_000);
  if (list.length >= 5) throw new ApiError(429, 'Too many reset requests. Please wait an hour and try again.');
  list.push(now);
  recent.set(ip, list);

  createResetLink(email, new URL(request.url).origin);
  // The same answer whether or not the email has an account, so the form cannot be used to find out who is on the team.
  return { ok: true };
});
