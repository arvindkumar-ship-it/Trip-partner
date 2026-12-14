import { adminRoute, paramId } from '@/lib/api';
import { setTourDeleted } from '@/lib/content';

export const POST = adminRoute<{ params: Promise<{ id: string }> }>(async (_request, { params }) => {
  await setTourDeleted(await paramId(params), false);
  return { ok: true };
});
