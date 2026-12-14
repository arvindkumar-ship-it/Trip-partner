import { adminRoute, readJson } from '@/lib/api';
import { setOffersDeleted } from '@/lib/content';

export const POST = adminRoute(async (request) => {
  const body = await readJson(request);
  const ids = Array.isArray(body.ids) ? body.ids.map(Number).filter((id) => Number.isInteger(id) && id > 0) : [];
  return { restored: await setOffersDeleted(ids, false) };
});
