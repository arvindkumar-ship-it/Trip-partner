import type { Metadata } from 'next';
import Link from 'next/link';
import { ToursBrowser } from '@/components/site/ToursBrowser';
import { publicOffers, publicTours } from '@/lib/content';
import { todayIso } from '@/lib/dates';
import { offerByTour } from '@/lib/offer-tags';

export const metadata: Metadata = { title: 'All tours', description: 'Every tour we run, with prices, dates and photos.' };

export default async function ToursPage() {
  const tours = await publicTours();
  const tags = Object.fromEntries(offerByTour(await publicOffers()));
  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-head__title">All tours</h1>
        <p className="page-head__lead">
          Prices are per person, for the full tour. Every trip can be adjusted for your group. <Link href="/contact">Ask us</Link> if you do not see the dates you need.
        </p>
      </header>
      {tours.length ? (
        <ToursBrowser tours={tours} today={todayIso()} offerTags={tags} />
      ) : (
        <div className="empty-block">
          <h2>New tours are on the way</h2>
          <p>Our team is finishing the next set of trips. Tell us where you would like to go and we will plan it with you.</p>
          <Link href="/contact" className="btn btn--primary">
            Plan a trip with us
          </Link>
        </div>
      )}
    </div>
  );
}
