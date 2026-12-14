import { ApiError, adminRoute, paramId, readJson } from '@/lib/api';
import { setEnquiryDeleted, setEnquiryStatus } from '@/lib/content';

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = adminRoute<Ctx>(async (request, { params }) => {
  const body = await readJson(request);
  if (body.status !== 'new' && body.status !== 'done') throw new ApiError(422, 'Unknown status.');
  await setEnquiryStatus(await paramId(params), body.status);
  return { ok: true };
});

export const DELETE = adminRoute<Ctx>(async (_request, { params }) => {
  await setEnquiryDeleted(await paramId(params), true);
  return { ok: true };
});
