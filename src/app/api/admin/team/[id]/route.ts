import { adminRoute, paramId } from '@/lib/api';
import { removeMember } from '@/lib/team';

export const DELETE = adminRoute<{ params: Promise<{ id: string }> }>(async (_request, { params, user }) => {
  await removeMember(user, await paramId(params));
  return { ok: true };
});
