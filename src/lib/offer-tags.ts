import type { Offer } from './types';

/** The first running offer for each tour, shown as a tag on its card. */
export function offerByTour(offers: Offer[]) {
  const map = new Map<number, string>();
  for (const offer of offers) if (offer.tourId !== null && !map.has(offer.tourId)) map.set(offer.tourId, offer.highlight);
  return map;
}
