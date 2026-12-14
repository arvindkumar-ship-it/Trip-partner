'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState, type FormEvent } from 'react';
import { RequestError, send } from '@/lib/client-api';
import { useSlow } from '@/lib/use-slow';
import { addDays, formatDate } from '@/lib/dates';
import type { Offer, OfferStatus } from '@/lib/types';
import { Field, focusFirstError } from '../Field';
import { Icon } from '../Icon';
import { OfferCard } from '../site/OfferCard';
import { EditorSection, Toggle, useUnsavedGuard } from './editor-kit';
import { useFeedback } from './Feedback';

type Values = { title: string; highlight: string; details: string; terms: string; validFrom: string; validUntil: string; tourId: string; isPublished: boolean };

const fromOffer = (offer: Offer | null, today: string): Values => ({
  title: offer?.title ?? '',
  highlight: offer?.highlight ?? '',
  details: offer?.details ?? '',
  terms: offer?.terms ?? '',
  validFrom: offer?.validFrom ?? today,
  validUntil: offer?.validUntil ?? '',
  tourId: offer?.tourId ? String(offer.tourId) : '',
  isPublished: offer?.isPublished ?? true,
});

function statusOf(values: Values, today: string): OfferStatus | null {
  if (!values.validFrom || !values.validUntil) return null;
  if (values.validUntil < today) return 'expired';
  if (values.validFrom > today) return 'upcoming';
  return 'active';
}

function endOfMonth(iso: string) {
  const [y, m] = iso.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}

export function OfferEditor({ offer, tours, today }: { offer: Offer | null; tours: { id: number; title: string }[]; today: string }) {
  const router = useRouter();
  const { toast, confirm } = useFeedback();
  const formRef = useRef<HTMLFormElement>(null);
  const initial = useMemo(() => fromOffer(offer, today), [offer, today]);
  const [values, setValues] = useState<Values>(initial);
  const [saved, setSaved] = useState(() => JSON.stringify(initial));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const slowSave = useSlow(busy);
  const isNew = offer === null;
  const dirty = JSON.stringify(values) !== saved;
  const guard = useUnsavedGuard(dirty);

  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors(({ [key]: _removed, ...rest }) => rest);
  };

  function validate() {
    const local: Record<string, string> = {};
    if (values.title.trim().length < 3) local.title = 'Please add a name for the offer.';
    if (values.title.trim().length > 90) local.title = 'Please keep the name under 90 characters.';
    if (values.highlight.trim().length < 2) local.highlight = 'Please add the discount, for example “15% off” or “₹2,000 off”.';
    if (values.highlight.trim().length > 24) local.highlight = 'Please keep this short, under 24 characters, so it fits on the card.';
    if (values.details.trim().length < 10) local.details = 'Please explain the offer in a sentence or two.';
    if (values.details.trim().length > 1000) local.details = 'Please keep the details under 1,000 characters.';
    if (values.terms.trim().length > 600) local.terms = 'Please keep the terms under 600 characters.';
    if (!values.validFrom) local.validFrom = 'Please choose the first day of the offer.';
    if (!values.validUntil) local.validUntil = 'Please choose the last day of the offer.';
    else if (values.validFrom && values.validUntil < values.validFrom) local.validUntil = 'The last day must be on or after the first day.';
    return local;
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const local = validate();
    setErrors(local);
    if (Object.keys(local).length) {
      setFormError(Object.keys(local).length > 1 ? 'A few details need fixing. They are marked in red.' : null);
      focusFirstError(formRef.current);
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      const body = { ...values, tourId: values.tourId ? Number(values.tourId) : null };
      const { offer: result } = isNew ? await send<{ offer: Offer }>('POST', '/api/admin/offers', body) : await send<{ offer: Offer }>('PUT', `/api/admin/offers/${offer.id}`, body);
      const message = !result.isPublished
        ? 'Offer saved. It is hidden from visitors.'
        : result.status === 'active'
          ? 'Offer saved. It is live on the website now.'
          : result.status === 'upcoming'
            ? `Offer saved. It appears on the website on ${formatDate(result.validFrom)}.`
            : 'Offer saved. It has ended, so visitors do not see it.';
      toast({ tone: 'success', message, link: result.isPublished && result.status === 'active' ? { label: 'View offers page', href: '/offers' } : undefined });
      guard.release();
      router.push('/admin/offers');
      router.refresh();
    } catch (error) {
      setBusy(false);
      if (error instanceof RequestError && Object.keys(error.fields).length) {
        setErrors(error.fields);
        setFormError(Object.keys(error.fields).length > 1 ? error.message : null);
        focusFirstError(formRef.current);
      } else {
        setFormError((error as Error).message);
      }
    }
  }

  async function remove() {
    if (!offer) return;
    const ok = await confirm({
      title: `Remove “${offer.title}”?`,
      body: <p>It disappears from the website straight away. You can restore it from “Recently removed” on the Offers page for 30 days.</p>,
      confirmLabel: 'Remove offer',
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await send('DELETE', `/api/admin/offers/${offer.id}`);
      guard.release();
      toast({
        tone: 'success',
        message: `“${offer.title}” was removed.`,
        action: {
          label: 'Undo',
          run: async () => {
            await send('POST', '/api/admin/offers/restore', { ids: [offer.id] });
            toast({ tone: 'success', message: `“${offer.title}” is back.` });
            router.refresh();
          },
        },
      });
      router.push('/admin/offers');
      router.refresh();
    } catch (error) {
      setBusy(false);
      toast({ tone: 'error', message: (error as Error).message });
    }
  }

  const status = statusOf(values, today);
  const linkedTour = tours.find((tour) => String(tour.id) === values.tourId);
  const preview: Offer = {
    id: 0,
    title: values.title.trim() || 'Offer name',
    highlight: values.highlight.trim() || '10% off',
    details: values.details.trim() || 'Offer details appear here.',
    terms: values.terms.trim(),
    validFrom: values.validFrom || today,
    validUntil: values.validUntil || addDays(today, 30),
    tourId: linkedTour?.id ?? null,
    tourTitle: linkedTour?.title ?? null,
    tourSlug: null,
    tourPhoto: null,
    isPublished: values.isPublished,
    status: status ?? 'active',
    updatedAt: '',
    deletedAt: null,
  };
  const quickEnds = [
    { label: 'In 2 weeks', value: addDays(values.validFrom || today, 13) },
    { label: 'End of this month', value: endOfMonth(values.validFrom || today) },
    { label: 'In 1 month', value: addDays(values.validFrom || today, 30) },
  ];

  return (
    <form ref={formRef} className="admin-page editor" onSubmit={save} noValidate>
      <div className="editor-top">
        <Link href="/admin/offers" className="back-link">
          <Icon name="arrowLeft" size={17} /> Offers
        </Link>
        <h1 className="admin-head__title">{isNew ? 'Add an offer' : 'Edit offer'}</h1>
      </div>

      <div className="offer-editor">
        <div className="offer-editor__form">
          <EditorSection title="The offer" id="sec-offer">
            <div className="form-grid form-grid--single">
              <Field label="Offer name" error={errors.title} hint="For example: Early-bird price for Spiti">
                <input className="input" value={values.title} onChange={(event) => set('title', event.target.value)} maxLength={120} />
              </Field>
              <Field label="Discount, in a few words" error={errors.highlight} hint="Shown large on the card. For example: 15% off, ₹3,000 off, Free airport pickup." count={{ value: values.highlight.trim().length, max: 24 }}>
                <input className="input" value={values.highlight} onChange={(event) => set('highlight', event.target.value)} maxLength={40} />
              </Field>
              <Field label="Offer details" error={errors.details} hint="Who it is for and what they get.">
                <textarea className="input input--short" rows={4} value={values.details} onChange={(event) => set('details', event.target.value)} />
              </Field>
              <Field label="Applies to" error={errors.tourId}>
                <select className="input" value={values.tourId} onChange={(event) => set('tourId', event.target.value)}>
                  <option value="">All tours</option>
                  {tours.map((tour) => (
                    <option key={tour.id} value={tour.id}>
                      {tour.title}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </EditorSection>

          <EditorSection title="When it runs" id="sec-when" description="The offer shows on the website on these days only, then hides itself.">
            <div className="form-grid">
              <Field label="First day" error={errors.validFrom}>
                <input className="input" type="date" value={values.validFrom} onChange={(event) => set('validFrom', event.target.value)} />
              </Field>
              <Field label="Last day" error={errors.validUntil}>
                <input className="input" type="date" value={values.validUntil} min={values.validFrom || undefined} onChange={(event) => set('validUntil', event.target.value)} />
              </Field>
              <div className="quick-dates form-grid__full">
                <span className="quick-dates__label">Quick pick for the last day:</span>
                {quickEnds.map((option) => (
                  <button key={option.label} type="button" className={`quick-dates__btn${values.validUntil === option.value ? ' is-selected' : ''}`} onClick={() => set('validUntil', option.value)}>
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
            {status ? (
              <p className={`status-line status-line--${status}`}>
                <Icon name={status === 'expired' ? 'alert' : status === 'upcoming' ? 'clock' : 'check'} size={16} />
                {status === 'active'
                  ? `Runs now until ${formatDate(values.validUntil)}.`
                  : status === 'upcoming'
                    ? `Starts showing on ${formatDate(values.validFrom)}.`
                    : `These dates are in the past, so visitors will not see this offer.`}
              </p>
            ) : null}
          </EditorSection>

          <EditorSection title="Terms" id="sec-terms">
            <Field label="Terms and conditions" optional error={errors.terms} hint="Shown in small print on the offer.">
              <textarea className="input input--short" rows={3} value={values.terms} onChange={(event) => set('terms', event.target.value)} />
            </Field>
          </EditorSection>

          <EditorSection title="On the website" id="sec-visible">
            <Toggle
              checked={values.isPublished}
              onChange={(value) => set('isPublished', value)}
              label="Show on website"
              description={values.isPublished ? 'Visitors see it on its dates.' : 'Hidden, even on its dates. Turn on when ready.'}
            />
          </EditorSection>

          {!isNew ? (
            <section className="danger-zone" aria-labelledby="danger-title">
              <div>
                <h2 id="danger-title" className="danger-zone__title">
                  Remove this offer
                </h2>
                <p className="danger-zone__text">Takes it off the website. You can restore it for 30 days.</p>
              </div>
              <button type="button" className="btn btn--danger-quiet" onClick={remove} disabled={busy}>
                <Icon name="trash" size={17} /> Remove offer
              </button>
            </section>
          ) : null}
        </div>

        <aside className="offer-editor__preview" aria-label="Preview">
          <p className="offer-editor__preview-label">Preview on the website</p>
          <OfferCard offer={preview} today={today} />
        </aside>
      </div>

      <div className="save-bar">
        <div className="save-bar__inner">
          <div className="save-bar__status" aria-live="polite">
            {slowSave ? (
              <span>
                <span className="spinner" aria-hidden="true" /> Still saving. The connection is slow; please keep this page open.
              </span>
            ) : formError ? (
              <span className="save-bar__error">
                <Icon name="alert" size={16} /> {formError}
              </span>
            ) : dirty ? (
              <span className="save-bar__dirty">Unsaved changes</span>
            ) : !isNew ? (
              <span className="save-bar__clean">
                <Icon name="check" size={16} /> All changes saved
              </span>
            ) : null}
          </div>
          <div className="save-bar__actions">
            <Link href="/admin/offers" className="btn btn--quiet">
              Cancel
            </Link>
            <button type="submit" className="btn btn--primary" disabled={busy || (!isNew && !dirty)}>
              {busy ? (
                <>
                  <span className="spinner" aria-hidden="true" /> Saving…
                </>
              ) : isNew ? (
                'Add offer'
              ) : (
                'Save changes'
              )}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
