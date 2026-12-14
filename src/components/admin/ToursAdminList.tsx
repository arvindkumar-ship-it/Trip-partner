'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { send } from '@/lib/client-api';
import { formatDateShort, timeAgo } from '@/lib/dates';
import { formatPrice, photoUrl, plural, tourPath } from '@/lib/format';
import type { Tour } from '@/lib/types';
import { Icon } from '../Icon';
import { useFeedback } from './Feedback';

export function ToursAdminList({ tours, deleted, today }: { tours: Tour[]; deleted: Tour[]; today: string }) {
  const router = useRouter();
  const { toast } = useFeedback();
  const [restoring, setRestoring] = useState<number | null>(null);
  const live = tours.filter((tour) => tour.isPublished).length;

  async function restore(tour: Tour) {
    setRestoring(tour.id);
    try {
      await send('POST', `/api/admin/tours/${tour.id}/restore`);
      toast({ tone: 'success', message: `“${tour.title}” is back${tour.isPublished ? ' and live on the website' : ''}.` });
      router.refresh();
    } catch (error) {
      toast({ tone: 'error', message: (error as Error).message });
    } finally {
      setRestoring(null);
    }
  }

  return (
    <div className="admin-page">
      <div className="admin-head">
        <div>
          <h1 className="admin-head__title">Tours</h1>
          <p className="admin-head__sub">
            {tours.length === 0 ? 'No tours yet.' : `${live} live on the website${tours.length - live ? ` · ${tours.length - live} hidden` : ''}`}
          </p>
        </div>
        <Link href="/admin/tours/new" className="btn btn--primary">
          <Icon name="plus" size={18} /> Add a tour
        </Link>
      </div>

      {tours.length === 0 ? (
        <div className="admin-empty">
          <span className="admin-empty__icon">
            <Icon name="compass" size={26} />
          </span>
          <h2>Add your first tour</h2>
          <p>Give it a name, a price, a few photos and the dates it leaves. It shows on the website as soon as you save.</p>
          <Link href="/admin/tours/new" className="btn btn--primary">
            <Icon name="plus" size={18} /> Add a tour
          </Link>
        </div>
      ) : (
        <ul className="row-list">
          {tours.map((tour) => {
            const next = tour.dates.find((date) => date >= today);
            const cover = tour.photos[0];
            return (
              <li key={tour.id} className="row">
                <Link href={`/admin/tours/${tour.id}`} className="row__main">
                  <span className="row__thumb">
                    {cover ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={photoUrl(cover, 480)} alt="" loading="lazy" />
                    ) : (
                      <Icon name="image" size={22} />
                    )}
                  </span>
                  <span className="row__text">
                    <span className="row__title">{tour.title}</span>
                    <span className="row__meta">
                      {formatPrice(tour.price)} · {plural(tour.durationDays, 'day')}{tour.photos.length ? ` · ${plural(tour.photos.length, 'photo')}` : ''}
                    </span>
                    <span className="row__chips">
                      {tour.isPublished ? (
                        <span className="chip chip--live">
                          <span className="chip__dot" /> Live
                        </span>
                      ) : (
                        <span className="chip chip--muted">
                          <Icon name="eyeOff" size={14} /> Hidden
                        </span>
                      )}
                      {tour.isFeatured ? (
                        <span className="chip">
                          <Icon name="star" size={14} /> On home page
                        </span>
                      ) : null}
                      {next ? (
                        <span className="chip chip--plain">
                          <Icon name="calendar" size={14} /> Next {formatDateShort(next)}
                        </span>
                      ) : (
                        <span className="chip chip--warn">
                          <Icon name="calendar" size={14} /> No upcoming dates
                        </span>
                      )}
                      {cover ? null : (
                        <span className="chip chip--warn">
                          <Icon name="image" size={14} /> No photos
                        </span>
                      )}
                    </span>
                  </span>
                  <span className="row__chevron" aria-hidden="true">
                    <Icon name="chevronRight" size={20} />
                  </span>
                </Link>
                {tour.isPublished ? (
                  <a className="row__side" href={tourPath(tour.slug)} target="_blank" rel="noopener noreferrer" title="Open this tour on the website">
                    <Icon name="external" size={17} />
                    <span className="visually-hidden">View “{tour.title}” on the website</span>
                  </a>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {deleted.length ? (
        <details className="trash">
          <summary>
            <Icon name="trash" size={17} /> Recently deleted ({deleted.length})
          </summary>
          <p className="trash__note">Deleted tours are kept for 30 days, so you can bring one back if it was removed by mistake.</p>
          <ul className="row-list row-list--compact">
            {deleted.map((tour) => (
              <li key={tour.id} className="row row--deleted">
                <span className="row__text">
                  <span className="row__title">{tour.title}</span>
                  <span className="row__meta">Deleted {timeAgo(tour.deletedAt!)}</span>
                </span>
                <button type="button" className="btn btn--sm" onClick={() => restore(tour)} disabled={restoring === tour.id}>
                  <Icon name="undo" size={16} /> Restore
                </button>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
