import { ApiError, publicRoute, readJson } from '@/lib/api';
import { clientIp } from '@/lib/auth';
import { createEnquiry } from '@/lib/content';

/** At most 6 enquiries an hour from one network: enough for a family, not for a bot. */
const recent = new Map<string, number[]>();

export const POST = publicRoute(async (request) => {
  const body = await readJson(request);
  // A field people never see; bots fill it in. Pretend it worked.
  if (typeof body.website === 'string' && body.website.trim()) return { ok: true };

  const ip = await clientIp();
  const now = Date.now();
  const list = (recent.get(ip) ?? []).filter((at) => now - at < 3_600_000);
  if (list.length >= 6) throw new ApiError(429, 'We have already received several messages from you. Please call or WhatsApp us instead, and we will help right away.');

  createEnquiry(body);
  list.push(now);
  recent.set(ip, list);
  return { ok: true };
});
