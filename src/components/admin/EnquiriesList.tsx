'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { send } from '@/lib/client-api';
import { formatTimestamp, timeAgo } from '@/lib/dates';
import { phoneDigits, whatsappLink } from '@/lib/format';
import type { Enquiry } from '@/lib/types';
import { Icon } from '../Icon';
import { useFeedback } from './Feedback';

type Filter = 'new' | 'done' | 'all';

export function EnquiriesList({ enquiries, companyName }: { enquiries: Enquiry[]; companyName: string }) {
  const router = useRouter();
  const { toast } = useFeedback();
  const counts = { new: enquiries.filter((item) => item.status === 'new').length, done: enquiries.filter((item) => item.status === 'done').length, all: enquiries.length };
  const [filter, setFilter] = useState<Filter>(counts.new > 0 || counts.all === 0 ? 'new' : 'all');
  const [busy, setBusy] = useState<number | null>(null);
  const shown = enquiries.filter((item) => filter === 'all' || item.status === filter);

  async function setStatus(item: Enquiry, status: 'new' | 'done') {
    setBusy(item.id);
    try {
      await send('PATCH', `/api/admin/enquiries/${item.id}`, { status });
      toast({
        tone: 'success',
        message: status === 'done' ? `Marked ${item.name}’s enquiry as handled.` : `Moved ${item.name}’s enquiry back to New.`,
        action: { label: 'Undo', run: () => setStatus(item, status === 'done' ? 'new' : 'done') },
      });
      router.refresh();
    } catch (error) {
      toast({ tone: 'error', message: (error as Error).message });
    } finally {
      setBusy(null);
    }
  }

  async function remove(item: Enquiry) {
    setBusy(item.id);
    try {
      await send('DELETE', `/api/admin/enquiries/${item.id}`);
      toast({
        tone: 'success',
        message: `Deleted the enquiry from ${item.name}.`,
        action: {
          label: 'Undo',
          run: async () => {
            await send('POST', `/api/admin/enquiries/${item.id}/restore`);
            router.refresh();
          },
        },
      });
      router.refresh();
    } catch (error) {
      toast({ tone: 'error', message: (error as Error).message });
    } finally {
      setBusy(null);
    }
  }

  const tabs: { key: Filter; label: string }[] = [
    { key: 'new', label: 'New' },
    { key: 'done', label: 'Handled' },
    { key: 'all', label: 'All' },
  ];

  return (
    <div className="admin-page">
      <div className="admin-head">
        <div>
          <h1 className="admin-head__title">Enquiries</h1>
          <p className="admin-head__sub">Messages sent from the website. Call or WhatsApp back, then mark them as handled.</p>
        </div>
      </div>

      <div className="segmented" role="tablist" aria-label="Show enquiries">
        {tabs.map((tab) => (
          <button key={tab.key} type="button" role="tab" aria-selected={filter === tab.key} className="segmented__btn" onClick={() => setFilter(tab.key)}>
            {tab.label} <span className="segmented__count">{counts[tab.key]}</span>
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <div className="admin-empty admin-empty--small">
          <span className="admin-empty__icon">
            <Icon name="inbox" size={26} />
          </span>
          <h2>{filter === 'new' ? 'No new enquiries' : filter === 'done' ? 'Nothing handled yet' : 'No enquiries yet'}</h2>
          <p>{filter === 'new' && counts.all ? 'You are all caught up.' : 'When someone sends the form on the website, it appears here.'}</p>
        </div>
      ) : (
        <ul className="enquiry-list">
          {shown.map((item) => {
            const greeting = `Hello ${item.name.split(' ')[0]}, this is ${companyName}. Thank you for your enquiry${item.tourTitle ? ` about ${item.tourTitle}` : ''}.`;
            return (
              <li key={item.id} className={`enquiry${item.status === 'done' ? ' enquiry--done' : ''}`}>
                <div className="enquiry__head">
                  <div>
                    <p className="enquiry__name">
                      {item.status === 'new' ? <span className="enquiry__new">New</span> : null}
                      {item.name}
                    </p>
                    <p className="enquiry__time" title={formatTimestamp(item.createdAt)}>
                      {timeAgo(item.createdAt)}
                    </p>
                  </div>
                </div>
                <dl className="enquiry__facts">
                  <div>
                    <dt>Tour</dt>
                    <dd>{item.tourTitle || 'Not chosen'}</dd>
                  </div>
                  <div>
                    <dt>When</dt>
                    <dd>{item.travelMonth || 'Not decided'}</dd>
                  </div>
                  <div>
                    <dt>Travellers</dt>
                    <dd>{item.travellers ?? '–'}</dd>
                  </div>
                  <div>
                    <dt>Phone</dt>
                    <dd>{item.phone}</dd>
                  </div>
                  {item.email ? (
                    <div>
                      <dt>Email</dt>
                      <dd className="enquiry__email">{item.email}</dd>
                    </div>
                  ) : null}
                </dl>
                {item.message ? <p className="enquiry__message">{item.message}</p> : null}
                <div className="enquiry__actions">
                  <a className="btn btn--sm btn--primary" href={`tel:${phoneDigits(item.phone)}`}>
                    <Icon name="phone" size={16} /> Call
                  </a>
                  <a className="btn btn--sm" href={whatsappLink(item.phone, greeting)} target="_blank" rel="noopener noreferrer">
                    <Icon name="chat" size={16} /> WhatsApp
                  </a>
                  {item.email ? (
                    <a className="btn btn--sm" href={`mailto:${item.email}?subject=${encodeURIComponent(`Your enquiry with ${companyName}`)}`}>
                      <Icon name="mail" size={16} /> Email
                    </a>
                  ) : null}
                  <span className="enquiry__spacer" />
                  {item.status === 'new' ? (
                    <button type="button" className="btn btn--sm" onClick={() => setStatus(item, 'done')} disabled={busy === item.id}>
                      <Icon name="check" size={16} /> Mark handled
                    </button>
                  ) : (
                    <button type="button" className="btn btn--sm btn--quiet" onClick={() => setStatus(item, 'new')} disabled={busy === item.id}>
                      Move back to New
                    </button>
                  )}
                  <button type="button" className="btn btn--sm btn--danger-quiet" onClick={() => remove(item)} disabled={busy === item.id}>
                    <Icon name="trash" size={16} />
                    <span className="visually-hidden">Delete enquiry from {item.name}</span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
