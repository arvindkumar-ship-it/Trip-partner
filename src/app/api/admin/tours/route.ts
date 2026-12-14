import { adminRoute, readJson } from '@/lib/api';
import { saveTour } from '@/lib/content';

export const POST = adminRoute(async (request) => ({ tour: saveTour(null, await readJson(request)) }));
