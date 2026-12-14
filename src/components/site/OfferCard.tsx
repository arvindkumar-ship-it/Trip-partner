import Link from 'next/link';
import type { ReactNode } from 'react';
import { daysBetween, formatDate } from '@/lib/dates';
import { tourPath } from '@/lib/format';
import type { Offer } from '@/lib/types';
import { Icon } from '../Icon';
import { TourPhoto } from './TourPhoto';

export function validityText(offer: Pick<Offer, 'validUntil'>, today: string) {
  const left = daysBetween(today, offer.validUntil);
  if (left < 0) return `Ended on ${formatDate(offer.validUntil)}`;
  if (left === 0) return 'Last day today';
  if (left === 1) return `Valid until tomorrow, ${formatDate(offer.validUntil)}`;
  return `Valid until ${formatDate(offer.validUntil)} · ${left} days left`;
}

export function OfferCard({ offer, today, compact = false }: { offer: Offer; today: string; compact?: boolean }) {
  const left = daysBetween(today, offer.validUntil);
  return (
    <article className={`offer-card${compact ? ' offer-card--compact' : ''}`}>
      <div className="offer-card__main">
        <p className="offer-card__highlight">{offer.highlight}</p>
        <h3 className="offer-card__title">{offer.title}</h3>
        {!compact ? <p className="offer-card__details">{offer.details}</p> : null}
        <p className={`offer-card__validity${left <= 7 ? ' offer-card__validity--soon' : ''}`}>
          <Icon name="calendar" size={16} />
          {validityText(offer, today)}
        </p>
        {!compact && offer.terms ? <p className="offer-card__terms">{offer.terms}</p> : null}
      </div>
      {offer.tourTitle ? (
        <TourLink slug={offer.tourSlug}>
          {!compact ? (
            <div className="offer-card__tour-photo">
              <TourPhoto photo={offer.tourPhoto} sizes="160px" fallbackLabel={offer.tourTitle} />
            </div>
          ) : null}
          <span className="offer-card__tour-text">
            <span className="offer-card__tour-label">Applies to</span>
            <span className="offer-card__tour-title">{offer.tourTitle}</span>
          </span>
          {offer.tourSlug ? <Icon name="arrowRight" size={18} /> : null}
        </TourLink>
      ) : (
        <p className="offer-card__all">
          <Icon name="check" size={16} /> Applies to all our tours
        </p>
      )}
    </article>
  );
}

function TourLink({ slug, children }: { slug: string | null; children: ReactNode }) {
  return slug ? (
    <Link href={tourPath(slug)} className="offer-card__tour">
      {children}
    </Link>
  ) : (
    <div className="offer-card__tour offer-card__tour--static">{children}</div>
  );
}
