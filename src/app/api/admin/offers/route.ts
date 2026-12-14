import { adminRoute, readJson } from '@/lib/api';
import { saveOffer } from '@/lib/content';

export const POST = adminRoute(async (request) => ({ offer: await saveOffer(null, await readJson(request)) }));
