import type { Metadata } from 'next';
import Link from 'next/link';
import { OfferCard } from '@/components/site/OfferCard';
import { publicOffers } from '@/lib/content';
import { todayIso } from '@/lib/dates';

export const metadata: Metadata = { title: 'Current offers', description: 'Offers running now on our tours, with the dates they are valid.' };

export default async function OffersPage() {
  const offers = await publicOffers();
  const today = todayIso();
  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-head__title">Current offers</h1>
        <p className="page-head__lead">Each offer shows the last day it is valid. Mention the offer when you enquire and we will apply it to your booking.</p>
      </header>
      {offers.length ? (
        <div className="offer-grid">
          {offers.map((offer) => (
            <OfferCard key={offer.id} offer={offer} today={today} />
          ))}
        </div>
      ) : (
        <div className="empty-block">
          <h2>No offers are running right now</h2>
          <p>New offers usually open before each season. Ask us about group and early-booking prices in the meantime.</p>
          <div className="empty-block__actions">
            <Link href="/tours" className="btn btn--primary">
              See all tours
            </Link>
            <Link href="/contact" className="btn">
              Contact us
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
