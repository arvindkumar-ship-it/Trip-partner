import { adminRoute, readJson } from '@/lib/api';
import { endOtherSessions } from '@/lib/auth';
import { changePassword } from '@/lib/team';

export const POST = adminRoute(async (request, { user }) => {
  await changePassword(user.id, await readJson(request));
  await endOtherSessions(user.id);
  return { ok: true };
});
