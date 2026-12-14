import { adminRoute, paramId, readJson } from '@/lib/api';
import { saveTour, setTourDeleted, setTourFlags } from '@/lib/content';

type Ctx = { params: Promise<{ id: string }> };

export const PUT = adminRoute<Ctx>(async (request, { params }) => ({ tour: await saveTour(await paramId(params), await readJson(request)) }));

export const PATCH = adminRoute<Ctx>(async (request, { params }) => {
  const body = await readJson(request);
  await setTourFlags(await paramId(params), {
    isPublished: typeof body.isPublished === 'boolean' ? body.isPublished : undefined,
    isFeatured: typeof body.isFeatured === 'boolean' ? body.isFeatured : undefined,
  });
  return { ok: true };
});

export const DELETE = adminRoute<Ctx>(async (_request, { params }) => {
  await setTourDeleted(await paramId(params), true);
  return { ok: true };
});
