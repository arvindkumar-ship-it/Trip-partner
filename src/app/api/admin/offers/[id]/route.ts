import { adminRoute, notFound, paramId, readJson } from '@/lib/api';
import { saveOffer, setOffersDeleted } from '@/lib/content';

type Ctx = { params: Promise<{ id: string }> };

export const PUT = adminRoute<Ctx>(async (request, { params }) => ({ offer: await saveOffer(await paramId(params), await readJson(request)) }));

export const DELETE = adminRoute<Ctx>(async (_request, { params }) => {
  const id = await paramId(params);
  if (await setOffersDeleted([id], true) === 0) throw notFound('offer');
  return { ids: [id] };
});
