'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { send } from '@/lib/client-api';
import { daysBetween, formatDate, timeAgo } from '@/lib/dates';
import type { Offer } from '@/lib/types';
import { Icon } from '../Icon';
import { useFeedback } from './Feedback';

function when(offer: Offer, today: string) {
  if (offer.status === 'expired') return `Ended ${formatDate(offer.validUntil)}`;
  if (offer.status === 'upcoming') return `Starts ${formatDate(offer.validFrom)} · ends ${formatDate(offer.validUntil)}`;
  const left = daysBetween(today, offer.validUntil);
  return left === 0 ? 'Last day today' : `Ends ${formatDate(offer.validUntil)} · ${left} day${left === 1 ? '' : 's'} left`;
}

export function OffersAdminList({ offers, deleted, today }: { offers: Offer[]; deleted: Offer[]; today: string }) {
  const router = useRouter();
  const { toast, confirm } = useFeedback();
  const [busy, setBusy] = useState(false);

  const groups: { key: Offer['status']; title: string; note: string; items: Offer[] }[] = [
    { key: 'active', title: 'Running now', note: 'Visitors can see these.', items: offers.filter((offer) => offer.status === 'active') },
    { key: 'upcoming', title: 'Starting later', note: 'These appear on the website on their first day.', items: offers.filter((offer) => offer.status === 'upcoming') },
    { key: 'expired', title: 'Ended', note: 'Visitors no longer see these. Remove them to keep this list tidy.', items: offers.filter((offer) => offer.status === 'expired') },
  ];
  const expired = groups[2]!.items;

  async function restore(ids: number[], label: string) {
    try {
      await send('POST', '/api/admin/offers/restore', { ids });
      toast({ tone: 'success', message: `${label} restored.` });
      router.refresh();
    } catch (error) {
      toast({ tone: 'error', message: (error as Error).message });
    }
  }

  async function removeExpired() {
    const ok = await confirm({
      title: `Remove ${expired.length === 1 ? 'the ended offer' : `all ${expired.length} ended offers`}?`,
      body: (
        <>
          <p>Visitors already cannot see {expired.length === 1 ? 'it' : 'them'}. This only clears {expired.length === 1 ? 'it' : 'them'} from your list:</p>
          <ul className="dialog__list">
            {expired.slice(0, 6).map((offer) => (
              <li key={offer.id}>{offer.title}</li>
            ))}
            {expired.length > 6 ? <li>and {expired.length - 6} more</li> : null}
          </ul>
          <p>You can restore them for 30 days.</p>
        </>
      ),
      confirmLabel: expired.length === 1 ? 'Remove offer' : `Remove ${expired.length} offers`,
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    try {
      const { ids } = await send<{ ids: number[] }>('POST', '/api/admin/offers/remove-expired');
      toast({
        tone: 'success',
        message: `${ids.length === 1 ? '1 ended offer' : `${ids.length} ended offers`} removed.`,
        action: { label: 'Undo', run: () => restore(ids, ids.length === 1 ? 'Offer' : 'Offers') },
      });
      router.refresh();
    } catch (error) {
      toast({ tone: 'error', message: (error as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-page">
      <div className="admin-head">
        <div>
          <h1 className="admin-head__title">Offers</h1>
          <p className="admin-head__sub">Offers show and hide themselves on the website by their dates.</p>
        </div>
        <Link href="/admin/offers/new" className="btn btn--primary">
          <Icon name="plus" size={18} /> Add an offer
        </Link>
      </div>

      {offers.length === 0 ? (
        <div className="admin-empty">
          <span className="admin-empty__icon">
            <Icon name="tag" size={26} />
          </span>
          <h2>No offers yet</h2>
          <p>Add a discount with a start and end date. It appears on the Offers page and on the tour it applies to, then hides itself when it ends.</p>
          <Link href="/admin/offers/new" className="btn btn--primary">
            <Icon name="plus" size={18} /> Add an offer
          </Link>
        </div>
      ) : (
        groups
          .filter((group) => group.items.length)
          .map((group) => (
            <section key={group.key} className="list-group" aria-labelledby={`group-${group.key}`}>
              <div className="list-group__head">
                <div>
                  <h2 className="list-group__title" id={`group-${group.key}`}>
                    {group.title} <span className="list-group__count">{group.items.length}</span>
                  </h2>
                  <p className="list-group__note">{group.note}</p>
                </div>
                {group.key === 'expired' ? (
                  <button type="button" className="btn btn--sm" onClick={removeExpired} disabled={busy}>
                    <Icon name="trash" size={16} /> Remove {group.items.length === 1 ? 'ended offer' : `all ${group.items.length} ended`}
                  </button>
                ) : null}
              </div>
              <ul className="row-list">
                {group.items.map((offer) => (
                  <li key={offer.id} className={`row${offer.status === 'expired' ? ' row--faded' : ''}`}>
                    <Link href={`/admin/offers/${offer.id}`} className="row__main">
                      <span className={`row__badge row__badge--${offer.status}`}>{offer.highlight}</span>
                      <span className="row__text">
                        <span className="row__title">{offer.title}</span>
                        <span className="row__meta">{when(offer, today)}</span>
                        <span className="row__chips">
                          <span className="chip chip--plain">
                            <Icon name="compass" size={14} /> {offer.tourTitle ?? 'All tours'}
                          </span>
                          {!offer.isPublished ? (
                            <span className="chip chip--muted">
                              <Icon name="eyeOff" size={14} /> Hidden
                            </span>
                          ) : offer.status === 'active' ? (
                            <span className="chip chip--live">
                              <span className="chip__dot" /> Live
                            </span>
                          ) : null}
                        </span>
                      </span>
                      <span className="row__chevron" aria-hidden="true">
                        <Icon name="chevronRight" size={20} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))
      )}

      {deleted.length ? (
        <details className="trash">
          <summary>
            <Icon name="trash" size={17} /> Recently removed ({deleted.length})
          </summary>
          <p className="trash__note">Removed offers are kept for 30 days.</p>
          <ul className="row-list row-list--compact">
            {deleted.map((offer) => (
              <li key={offer.id} className="row row--deleted">
                <span className="row__text">
                  <span className="row__title">
                    {offer.highlight} · {offer.title}
                  </span>
                  <span className="row__meta">Removed {timeAgo(offer.deletedAt!)}</span>
                </span>
                <button type="button" className="btn btn--sm" onClick={() => restore([offer.id], `“${offer.title}”`)}>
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
