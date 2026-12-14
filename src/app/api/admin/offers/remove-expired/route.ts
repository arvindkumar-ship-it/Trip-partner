import { adminRoute } from '@/lib/api';
import { expiredOfferIds, setOffersDeleted } from '@/lib/content';

export const POST = adminRoute(async () => {
  const ids = await expiredOfferIds();
  await setOffersDeleted(ids, true);
  return { ids };
});
