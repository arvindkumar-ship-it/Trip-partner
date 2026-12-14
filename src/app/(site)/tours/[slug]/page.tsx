import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { Icon } from '@/components/Icon';
import { EnquiryForm } from '@/components/site/EnquiryForm';
import { Gallery } from '@/components/site/Gallery';
import { TourCard } from '@/components/site/TourCard';
import { validityText } from '@/components/site/OfferCard';
import { currentUser } from '@/lib/auth';
import { adminTour, publicOffers, publicTour, publicTours, siteSettings } from '@/lib/content';
import { addDays, formatDateShort, formatRange, todayIso } from '@/lib/dates';
import { durationLabel, formatPrice, idFromSlug, photoUrl, plural, tourPath, whatsappLink } from '@/lib/format';
import { offerByTour } from '@/lib/offer-tags';

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  const id = idFromSlug(slug);
  if (!id) return { tour: null, preview: false };
  const tour = await publicTour(id);
  if (tour) return { tour, preview: false };
  // Signed-in team members can preview a hidden tour before it goes live.
  if (await currentUser()) {
    const hidden = await adminTour(id);
    if (hidden) return { tour: hidden, preview: true };
  }
  return { tour: null, preview: false };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { tour } = await load((await params).slug);
  if (!tour) return { title: 'Tour not found' };
  const cover = tour.photos[0];
  return {
    title: tour.title,
    description: tour.summary,
    alternates: { canonical: tourPath(tour.slug) },
    openGraph: { title: tour.title, description: tour.summary, images: cover ? [{ url: photoUrl(cover, 1600), width: Math.min(1600, cover.width) }] : undefined },
  };
}

export default async function TourPage({ params }: Props) {
  const { slug } = await params;
  const { tour, preview } = await load(slug);
  if (!tour) notFound();
  if (tour.slug !== slug) permanentRedirect(tourPath(tour.slug));

  const today = todayIso();
  const settings = await siteSettings();
  const upcoming = tour.dates.filter((date) => date >= today);
  const offers = (await publicOffers()).filter((offer) => offer.tourId === tour.id || offer.tourId === null);
  const others = (await publicTours())
    .filter((other) => other.id !== tour.id)
    .slice(0, 3);
  const otherTags = offerByTour(await publicOffers());
  const paragraphs = tour.description.split(/\n{2,}/);
  const firstShown = 6;

  return (
    <div className="page tour-page">
      {preview ? (
        <div className="preview-banner" role="status">
          <Icon name="eyeOff" size={18} />
          <span>
            <strong>Preview.</strong> This tour is hidden, so visitors cannot see this page. Only signed-in team members can.
          </span>
          <Link href={`/admin/tours/${tour.id}`} className="btn btn--sm">
            Edit tour
          </Link>
        </div>
      ) : null}

      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/tours">
          <Icon name="arrowLeft" size={16} /> All tours
        </Link>
      </nav>

      <header className="tour-head">
        <p className="tour-head__place">
          <Icon name="pin" size={17} /> {tour.destination}
        </p>
        <h1 className="tour-head__title">{tour.title}</h1>
        <ul className="tour-head__facts">
          <li>
            <Icon name="clock" size={17} /> {durationLabel(tour.durationDays)}
          </li>
          <li>
            <Icon name="calendar" size={17} /> {upcoming.length ? `Next departure ${formatDateShort(upcoming[0]!)}` : 'Dates on request'}
          </li>
          {tour.photos.length ? (
            <li>
              <Icon name="image" size={17} /> {plural(tour.photos.length, 'photo')}
            </li>
          ) : null}
        </ul>
      </header>

      <Gallery photos={tour.photos} title={tour.title} />

      <div className="tour-layout">
        <div className="tour-layout__main">
          <p className="tour-summary">{tour.summary}</p>
          <div className="prose">
            {paragraphs.map((paragraph, index) => (
              <p key={index}>
                {paragraph.split('\n').map((line, lineIndex, lines) => (
                  <span key={lineIndex}>
                    {line}
                    {lineIndex < lines.length - 1 ? <br /> : null}
                  </span>
                ))}
              </p>
            ))}
          </div>

          <section className="tour-dates" aria-labelledby="dates-heading">
            <h2 id="dates-heading" className="tour-section-title">
              Departure dates
            </h2>
            {upcoming.length ? (
              <>
                <ul className="date-list">
                  {upcoming.slice(0, firstShown).map((date) => (
                    <DateRow key={date} date={date} days={tour.durationDays} />
                  ))}
                </ul>
                {upcoming.length > firstShown ? (
                  <details className="date-more">
                    <summary>Show {plural(upcoming.length - firstShown, 'more date')}</summary>
                    <ul className="date-list">
                      {upcoming.slice(firstShown).map((date) => (
                        <DateRow key={date} date={date} days={tour.durationDays} />
                      ))}
                    </ul>
                  </details>
                ) : null}
                <p className="tour-dates__note">Need a different date? We can run this tour privately for your group.</p>
              </>
            ) : (
              <p className="tour-dates__none">
                No fixed dates are open right now. We can run this tour on dates that suit your group. <a href="#enquire">Ask us</a>.
              </p>
            )}
          </section>
        </div>

        <aside className="booking-card" aria-label="Price and booking">
          <p className="booking-card__label">Price per person</p>
          <p className="booking-card__price">{formatPrice(tour.price)}</p>
          <p className="booking-card__sub">for {durationLabel(tour.durationDays)}</p>

          {offers.length ? (
            <ul className="booking-card__offers">
              {offers.map((offer) => (
                <li key={offer.id}>
                  <Icon name="tag" size={16} />
                  <span>
                    <strong>{offer.highlight}</strong> {offer.title}
                    <span className="booking-card__offer-date">{validityText(offer, today)}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : null}

          <div className="booking-card__actions">
            <a href="#enquire" className="btn btn--primary btn--lg btn--block">
              Enquire about this tour
            </a>
            {settings.whatsapp ? (
              <a className="btn btn--block" href={whatsappLink(settings.whatsapp, `Hello, I am interested in the "${tour.title}" tour.`)} target="_blank" rel="noopener noreferrer">
                <Icon name="chat" size={18} /> Ask on WhatsApp
              </a>
            ) : null}
          </div>
          <p className="booking-card__note">No payment to enquire. We confirm availability and the final price with you first.</p>
        </aside>
      </div>

      <section id="enquire" className="enquire-block" aria-labelledby="enquire-heading">
        <div className="enquire-block__intro">
          <h2 id="enquire-heading" className="section__title">
            Enquire about {tour.title}
          </h2>
          <p>Leave your details and we will call you to confirm dates, rooms and the final price.</p>
        </div>
        <EnquiryForm fixedTour={{ id: tour.id, title: tour.title }} submitLabel="Send enquiry" />
      </section>

      {others.length ? (
        <section className="section section--flush" aria-labelledby="others-heading">
          <div className="section__head">
            <h2 id="others-heading" className="section__title">
              Other tours
            </h2>
            <Link href="/tours" className="text-link">
              All tours <Icon name="arrowRight" size={16} />
            </Link>
          </div>
          <div className="tour-grid">
            {others.map((other) => (
              <TourCard key={other.id} tour={other} today={today} offerHighlight={otherTags.get(other.id)} />
            ))}
          </div>
        </section>
      ) : null}

      <div className="mobile-book-bar">
        <div>
          <span className="mobile-book-bar__price">{formatPrice(tour.price)}</span>
          <span className="mobile-book-bar__sub"> per person</span>
        </div>
        <a href="#enquire" className="btn btn--primary">
          Enquire
        </a>
      </div>
    </div>
  );
}

function DateRow({ date, days }: { date: string; days: number }) {
  return (
    <li className="date-row">
      <Icon name="calendar" size={17} />
      <span className="date-row__range">{formatRange(date, addDays(date, days - 1))}</span>
      <span className="date-row__day">Starts {formatDateShort(date).split(',')[0]}</span>
    </li>
  );
}
