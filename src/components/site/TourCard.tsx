import Link from 'next/link';
import { formatDateShort } from '@/lib/dates';
import { formatPrice, plural, tourPath } from '@/lib/format';
import type { Tour } from '@/lib/types';
import { Icon } from '../Icon';
import { TourPhoto } from './TourPhoto';

export function TourCard({ tour, today, offerHighlight, priority = false }: { tour: Tour; today: string; offerHighlight?: string; priority?: boolean }) {
  const upcoming = tour.dates.filter((date) => date >= today);
  return (
    <article className="tour-card">
      <Link href={tourPath(tour.slug)} className="tour-card__link">
        <div className="tour-card__media">
          <TourPhoto
            photo={tour.photos[0]}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 380px"
            fallbackLabel={tour.destination}
            priority={priority}
          />
          {offerHighlight ? (
            <span className="tour-card__offer">
              <Icon name="tag" size={14} /> {offerHighlight}
            </span>
          ) : null}
        </div>
        <div className="tour-card__body">
          <p className="tour-card__place">{tour.destination}</p>
          <h3 className="tour-card__title">{tour.title}</h3>
          <p className="tour-card__summary">{tour.summary}</p>
          <dl className="tour-card__facts">
            <div>
              <dt className="visually-hidden">Length</dt>
              <dd>
                <Icon name="clock" size={16} /> {plural(tour.durationDays, 'day')}
              </dd>
            </div>
            <div>
              <dt className="visually-hidden">Next departure</dt>
              <dd>
                <Icon name="calendar" size={16} />
                {upcoming.length ? `Next: ${formatDateShort(upcoming[0]!)}` : 'Dates on request'}
              </dd>
            </div>
          </dl>
          <div className="tour-card__footer">
            <p className="tour-card__price">
              <span className="tour-card__price-label">From</span> <strong>{formatPrice(tour.price)}</strong>
              <span className="tour-card__price-label"> per person</span>
            </p>
            <span className="tour-card__more" aria-hidden="true">
              <Icon name="arrowRight" size={18} />
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
}
