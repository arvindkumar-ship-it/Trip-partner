import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { OfferCard } from '@/components/site/OfferCard';
import { TourCard } from '@/components/site/TourCard';
import { TourPhoto } from '@/components/site/TourPhoto';
import { publicOffers, publicTours, siteSettings } from '@/lib/content';
import { addDays, formatDateShort, formatRange, todayIso } from '@/lib/dates';
import { formatPrice, phoneDigits, plural, tourPath, whatsappLink } from '@/lib/format';
import { offerByTour } from '@/lib/offer-tags';
import type { Tour } from '@/lib/types';

function departures(tours: Tour[], today: string, limit: number) {
  return tours
    .flatMap((tour) => tour.dates.filter((date) => date >= today).map((date) => ({ tour, date })))
    .sort((a, b) => a.date.localeCompare(b.date) || a.tour.title.localeCompare(b.tour.title))
    .slice(0, limit);
}

export default async function HomePage() {
  const settings = await siteSettings();
  const today = todayIso();
  const tours = await publicTours();
  const offers = await publicOffers();
  const featured = tours.filter((tour) => tour.isFeatured);
  const shown = (featured.length ? featured : tours).slice(0, 6);
  const heroTour = shown.find((tour) => tour.photos.length) ?? tours.find((tour) => tour.photos.length);
  const soon = departures(tours, today, 5);
  const offerTags = offerByTour(offers);

  return (
    <>
      <section className="hero">
        <div className="hero__inner">
          <div className="hero__text">
            <p className="hero__company">{settings.company_name}</p>
            <h1 className="hero__title">{settings.tagline}</h1>
            <div className="hero__actions">
              <Link href="/tours" className="btn btn--primary btn--lg">
                See all tours <Icon name="arrowRight" size={18} />
              </Link>
              <Link href="/contact" className="btn btn--lg">
                Plan a trip with us
              </Link>
            </div>
            <p className="hero__contact">
              Prefer to talk? Call <a href={`tel:${phoneDigits(settings.phone)}`}>{settings.phone}</a>
              {settings.office_hours ? <>
                  <span className="hero__sep"> · </span>
                  <span className="hero__hours">{settings.office_hours}</span>
                </> : null}
            </p>
          </div>

          {heroTour ? (
            <Link href={tourPath(heroTour.slug)} className="hero__feature">
              <TourPhoto photo={heroTour.photos[0]} sizes="(max-width: 900px) 100vw, 560px" fallbackLabel={heroTour.destination} priority />
              <span className="hero__caption">
                <span className="hero__caption-place">{heroTour.destination}</span>
                <span className="hero__caption-title">{heroTour.title}</span>
                <span className="hero__caption-meta">
                  {plural(heroTour.durationDays, 'day')} · from {formatPrice(heroTour.price)}
                </span>
              </span>
            </Link>
          ) : soon.length ? (
            <DepartureList items={soon} title="Leaving soon" />
          ) : null}
        </div>
      </section>

      {shown.length ? (
        <section className="section" aria-labelledby="featured-heading">
          <div className="section__head">
            <div>
              <h2 id="featured-heading" className="section__title">
                {featured.length ? 'Featured tours' : 'Our tours'}
              </h2>
              <p className="section__lead">Trips our team has taken, tested and timed, ready to book.</p>
            </div>
            <Link href="/tours" className="text-link">
              All {plural(tours.length, 'tour')} <Icon name="arrowRight" size={16} />
            </Link>
          </div>
          <div className="tour-grid">
            {shown.map((tour) => (
              <TourCard key={tour.id} tour={tour} today={today} offerHighlight={offerTags.get(tour.id)} />
            ))}
          </div>
        </section>
      ) : (
        <section className="section">
          <div className="empty-block">
            <h2>New tours are on the way</h2>
            <p>Our team is finishing the next set of trips. Tell us where you would like to go and we will plan it with you.</p>
            <Link href="/contact" className="btn btn--primary">
              Plan a trip with us
            </Link>
          </div>
        </section>
      )}

      {offers.length ? (
        <section className="section section--tint" aria-labelledby="offers-heading">
          <div className="section__inner">
            <div className="section__head">
              <div>
                <h2 id="offers-heading" className="section__title">
                  Offers running now
                </h2>
                <p className="section__lead">Each offer has an end date, shown on the card.</p>
              </div>
              <Link href="/offers" className="text-link">
                Offer details <Icon name="arrowRight" size={16} />
              </Link>
            </div>
            <div className="offer-grid offer-grid--compact">
              {offers.slice(0, 3).map((offer) => (
                <OfferCard key={offer.id} offer={offer} today={today} compact />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section className="section about" aria-labelledby="about-heading">
        <div className="about__text">
          <h2 id="about-heading" className="section__title">
            About {settings.company_name}
          </h2>
          {settings.intro.split(/\n{2,}/).map((paragraph, index) => (
            <p key={index} className="about__para">
              {paragraph}
            </p>
          ))}
        </div>
        <aside className="contact-card" aria-label="Contact us">
          <h3 className="contact-card__title">Talk to us about a trip</h3>
          <p className="contact-card__text">Tell us who is travelling and when. We will suggest the tour and dates that suit you.</p>
          <div className="contact-card__actions">
            <a className="btn btn--primary btn--block" href={`tel:${phoneDigits(settings.phone)}`}>
              <Icon name="phone" size={18} /> Call {settings.phone}
            </a>
            {settings.whatsapp ? (
              <a className="btn btn--block" href={whatsappLink(settings.whatsapp, `Hello ${settings.company_name}, I would like to plan a trip.`)} target="_blank" rel="noopener noreferrer">
                <Icon name="chat" size={18} /> Message on WhatsApp
              </a>
            ) : null}
            <Link className="btn btn--quiet btn--block" href="/contact">
              Or send us an enquiry
            </Link>
          </div>
        </aside>
      </section>

      {heroTour && soon.length ? (
        <section className="section section--narrow" aria-labelledby="soon-heading">
          <DepartureList items={soon} title="Leaving soon" headingId="soon-heading" wide />
        </section>
      ) : null}
    </>
  );
}

function DepartureList({ items, title, headingId, wide = false }: { items: { tour: Tour; date: string }[]; title: string; headingId?: string; wide?: boolean }) {
  return (
    <div className={`departures${wide ? ' departures--wide' : ''}`}>
      <h2 className="departures__title" id={headingId}>
        {title}
      </h2>
      <ol className="departures__list">
        {items.map(({ tour, date }) => (
          <li key={`${tour.id}-${date}`}>
            <Link href={tourPath(tour.slug)} className="departures__row">
              <span className="departures__date">
                <span className="departures__day">{formatDateShort(date)}</span>
                <span className="departures__range">{formatRange(date, addDays(date, tour.durationDays - 1))}</span>
              </span>
              <span className="departures__tour">
                <span className="departures__name">{tour.title}</span>
                <span className="departures__meta">
                  {plural(tour.durationDays, 'day')} · from {formatPrice(tour.price)}
                </span>
              </span>
              <Icon name="chevronRight" size={18} />
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
