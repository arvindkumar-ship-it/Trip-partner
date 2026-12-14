import { adminRoute, readJson } from '@/lib/api';
import { saveSettings } from '@/lib/content';

export const PUT = adminRoute(async (request) => ({ settings: await saveSettings(await readJson(request)) }));
