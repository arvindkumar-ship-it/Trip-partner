import { ApiError, publicRoute, readJson } from '@/lib/api';
import { checkCredentials, clearLoginFailures, clientIp, createSession, loginLockedFor, recordLoginFailure } from '@/lib/auth';

export const POST = publicRoute(async (request) => {
  const body = await readJson(request);
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!email || !password) throw new ApiError(422, 'Please enter your email and password.');

  const ip = await clientIp();
  const minutes = await loginLockedFor(email, ip);
  if (minutes > 0) throw new ApiError(429, `Too many wrong passwords. For safety, sign-in is paused for ${minutes} minute${minutes === 1 ? '' : 's'}.`);

  const user = await checkCredentials(email, password);
  if (!user) {
    await recordLoginFailure(email, ip);
    throw new ApiError(401, 'That email and password do not match. Please check both and try again.');
  }
  await clearLoginFailures(email);
  await createSession(user.id);
  return { ok: true };
});
