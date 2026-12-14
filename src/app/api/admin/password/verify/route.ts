import { ApiError, adminRoute, invalid, readJson } from '@/lib/api';
import { clearLoginFailures, clientIp, loginLockedFor, recordLoginFailure } from '@/lib/auth';
import { checkCurrentPassword } from '@/lib/team';

/** Step one of changing a password: check the current one before asking for a new one. */
export const POST = adminRoute(async (request, { user }) => {
  const body = await readJson(request);
  const ip = await clientIp();
  const minutes = await loginLockedFor(user.email, ip);
  if (minutes > 0) throw new ApiError(429, `Too many wrong passwords. For safety, please wait ${minutes} minute${minutes === 1 ? '' : 's'}, or use "Forgot your password?".`);
  if (!await checkCurrentPassword(user.id, body.current)) {
    await recordLoginFailure(user.email, ip);
    throw invalid({ current: 'That is not your current password.' });
  }
  await clearLoginFailures(user.email);
  return { ok: true };
});
