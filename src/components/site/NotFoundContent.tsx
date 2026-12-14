import Link from 'next/link';
import { publicTours } from '@/lib/content';
import { formatPrice, plural, tourPath } from '@/lib/format';
import { Icon } from '../Icon';

/** The body of every "page not found": a clear way back, plus the tours people most likely wanted. */
export async function NotFoundContent() {
  const tours = (await publicTours()).slice(0, 4);
  return (
    <div className="page">
      <section className="lost" aria-labelledby="lost-title">
        <div>
          <p className="lost__code" aria-hidden="true">
            404
          </p>
          <p className="lost__eyebrow">Page not found</p>
          <h1 className="lost__title" id="lost-title">
            This page took a different route
          </h1>
          <p className="lost__text">The link may be mistyped, or the tour or offer it pointed to has ended. Everything else is right where you left it.</p>
          <div className="lost__actions">
            <Link href="/tours" className="btn btn--primary btn--lg">
              See all tours <Icon name="arrowRight" size={18} />
            </Link>
            <Link href="/" className="btn btn--lg">
              Go to the home page
            </Link>
          </div>
        </div>

        <aside className="lost__aside" aria-labelledby="lost-aside-title">
          <h2 className="lost__aside-title" id="lost-aside-title">
            {tours.length ? 'Tours you might be looking for' : 'Where to next'}
          </h2>
          <ul className="lost__links">
            {tours.length
              ? tours.map((tour) => (
                  <li key={tour.id}>
                    <Link href={tourPath(tour.slug)} className="lost__link">
                      <span className="lost__link-text">
                        <span className="lost__link-title">{tour.title}</span>
                        <span className="lost__link-meta">
                          {tour.destination} · {plural(tour.durationDays, 'day')} · from {formatPrice(tour.price)}
                        </span>
                      </span>
                      <Icon name="chevronRight" size={18} />
                    </Link>
                  </li>
                ))
              : [
                  { href: '/tours', title: 'All tours', meta: 'Every trip we run, with dates and prices' },
                  { href: '/offers', title: 'Current offers', meta: 'Discounts running right now' },
                  { href: '/contact', title: 'Plan a trip with us', meta: 'Tell us where you want to go' },
                ].map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className="lost__link">
                      <span className="lost__link-text">
                        <span className="lost__link-title">{item.title}</span>
                        <span className="lost__link-meta">{item.meta}</span>
                      </span>
                      <Icon name="chevronRight" size={18} />
                    </Link>
                  </li>
                ))}
          </ul>
        </aside>
      </section>
    </div>
  );
}
