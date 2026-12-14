import { ApiError, publicRoute, readJson } from '@/lib/api';
import { resetPassword } from '@/lib/password-reset';

export const POST = publicRoute(async (request) => {
  const body = await readJson(request);
  if (typeof body.token !== 'string') throw new ApiError(400, 'This reset link is not complete. Please copy the whole link again.');
  await resetPassword(body.token, body);
  return { ok: true };
});
