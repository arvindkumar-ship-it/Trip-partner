import { ApiError, publicRoute, readJson } from '@/lib/api';
import { clientIp, recentEvents, recordEvent } from '@/lib/auth';
import { createEnquiry } from '@/lib/content';

/** At most 6 enquiries an hour from one network: enough for a family, not for a bot. */
export const POST = publicRoute(async (request) => {
  const body = await readJson(request);
  // A field people never see; bots fill it in. Pretend it worked.
  if (typeof body.website === 'string' && body.website.trim()) return { ok: true };

  const key = `enquiry:${await clientIp()}`;
  if ((await recentEvents(key, 3_600_000)).count >= 6) {
    throw new ApiError(429, 'We have already received several messages from you. Please call or WhatsApp us instead, and we will help right away.');
  }

  await createEnquiry(body);
  await recordEvent(key);
  return { ok: true };
});
