import { adminRoute, paramId } from '@/lib/api';
import { setEnquiryDeleted } from '@/lib/content';

export const POST = adminRoute<{ params: Promise<{ id: string }> }>(async (_request, { params }) => {
  await setEnquiryDeleted(await paramId(params), false);
  return { ok: true };
});
