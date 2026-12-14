import { adminRoute } from '@/lib/api';
import { expiredOfferIds, setOffersDeleted } from '@/lib/content';

export const POST = adminRoute(async () => {
  const ids = expiredOfferIds();
  setOffersDeleted(ids, true);
  return { ids };
});
