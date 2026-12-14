'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState, type FormEvent } from 'react';
import { RequestError, send } from '@/lib/client-api';
import { useSlow } from '@/lib/use-slow';
import { formatPrice, tourPath } from '@/lib/format';
import type { Tour } from '@/lib/types';
import { Field, focusFirstError } from '../Field';
import { Icon } from '../Icon';
import { DatesEditor, EditorSection, Toggle, useUnsavedGuard } from './editor-kit';
import { useFeedback } from './Feedback';
import { itemsFromPhotos, PhotoManager, type PhotoItem } from './PhotoManager';

type Values = {
  title: string;
  destination: string;
  durationDays: string;
  price: string;
  summary: string;
  description: string;
  isPublished: boolean;
  isFeatured: boolean;
  dates: string[];
};

const fromTour = (tour: Tour | null): Values => ({
  title: tour?.title ?? '',
  destination: tour?.destination ?? '',
  durationDays: tour ? String(tour.durationDays) : '',
  price: tour ? String(tour.price) : '',
  summary: tour?.summary ?? '',
  description: tour?.description ?? '',
  isPublished: tour?.isPublished ?? true,
  isFeatured: tour?.isFeatured ?? false,
  dates: tour?.dates ?? [],
});

const snapshot = (values: Values, photos: PhotoItem[]) => JSON.stringify([values, photos.map((item) => [item.photo?.id ?? item.key, item.alt])]);

const digitsOnly = (value: string) => value.replace(/[^\d]/g, '');

function validate(values: Values): Record<string, string> {
  const errors: Record<string, string> = {};
  const title = values.title.trim();
  if (!title) errors.title = 'Please add a tour name.';
  else if (title.length < 3) errors.title = 'The tour name is too short.';
  else if (title.length > 90) errors.title = 'Please keep the tour name under 90 characters.';
  if (values.destination.trim().length < 2) errors.destination = 'Please add the places this tour covers.';
  else if (values.destination.trim().length > 90) errors.destination = 'Please keep this under 90 characters.';
  const days = Number(values.durationDays);
  if (!values.durationDays || !Number.isInteger(days) || days < 1) errors.durationDays = 'Please enter the number of days.';
  else if (days > 60) errors.durationDays = 'A tour can be up to 60 days long.';
  const price = Number(digitsOnly(values.price));
  if (!digitsOnly(values.price) || price < 1) errors.price = 'Please enter the price per person, numbers only.';
  else if (price > 9_999_999) errors.price = 'That price looks too high. Please check the number.';
  const summary = values.summary.trim();
  if (!summary) errors.summary = 'Please add a short summary. It appears on the tour cards.';
  else if (summary.length < 10) errors.summary = 'The summary is too short. Please write at least one full sentence.';
  else if (summary.length > 220) errors.summary = `Please keep the summary under 220 characters (now ${summary.length}).`;
  const description = values.description.trim();
  if (!description) errors.description = 'Please describe the tour.';
  else if (description.length < 20) errors.description = 'The description is too short. Please add a few sentences.';
  else if (description.length > 6000) errors.description = `Please keep the description under 6,000 characters (now ${description.length.toLocaleString('en-IN')}).`;
  return errors;
}

export function TourEditor({ tour, today }: { tour: Tour | null; today: string }) {
  const router = useRouter();
  const { toast, confirm } = useFeedback();
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<Values>(() => fromTour(tour));
  const [photos, setPhotos] = useState<PhotoItem[]>(() => itemsFromPhotos(tour?.photos ?? []));
  const [saved, setSaved] = useState(() => snapshot(fromTour(tour), itemsFromPhotos(tour?.photos ?? [])));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'saving' | 'deleting' | null>(null);

  const slowSave = useSlow(busy === 'saving');
  const isNew = tour === null;
  const dirty = useMemo(() => snapshot(values, photos) !== saved, [values, photos, saved]);
  const guard = useUnsavedGuard(dirty);
  const uploading = photos.filter((item) => item.status === 'uploading').length;
  const failed = photos.filter((item) => item.status === 'failed').length;

  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors(({ [key]: _removed, ...rest }) => rest);
  };

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const local = validate(values);
    if (uploading) local.photos = `Please wait until ${uploading === 1 ? 'the photo finishes' : `all ${uploading} photos finish`} uploading.`;
    else if (failed) local.photos = 'Some photos did not upload. Retry or remove them first.';
    setErrors(local);
    if (Object.keys(local).length) {
      setFormError(Object.keys(local).length === 1 ? null : 'A few details need fixing. They are marked in red.');
      focusFirstError(formRef.current);
      return;
    }

    setBusy('saving');
    setFormError(null);
    try {
      const body = {
        ...values,
        durationDays: Number(values.durationDays),
        price: Number(digitsOnly(values.price)),
        photos: photos.filter((item) => item.photo).map((item) => ({ id: item.photo!.id, alt: item.alt })),
      };
      const { tour: result } = isNew ? await send<{ tour: Tour }>('POST', '/api/admin/tours', body) : await send<{ tour: Tour }>('PUT', `/api/admin/tours/${tour.id}`, body);
      const visible = result.isPublished;
      toast({
        tone: 'success',
        message: isNew ? (visible ? `“${result.title}” is added and live on the website.` : `“${result.title}” is saved. It stays hidden until you turn on “Show on website”.`) : visible ? 'Changes saved. They are live on the website now.' : 'Changes saved. This tour is hidden from visitors.',
        link: visible ? { label: 'View on website', href: tourPath(result.slug) } : undefined,
      });
      if (isNew) {
        guard.release();
        router.push('/admin/tours');
        router.refresh();
      } else {
        const fresh = fromTour(result);
        const freshPhotos = itemsFromPhotos(result.photos);
        setValues(fresh);
        setPhotos(freshPhotos);
        setSaved(snapshot(fresh, freshPhotos));
        setBusy(null);
        router.refresh();
      }
    } catch (error) {
      setBusy(null);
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
    if (!tour) return;
    const ok = await confirm({
      title: `Delete “${tour.title}”?`,
      body: (
        <>
          <p>It disappears from the website straight away, along with its photos and dates.</p>
          <p>You can restore it from “Recently deleted” on the Tours page for 30 days.</p>
        </>
      ),
      confirmLabel: 'Delete tour',
      danger: true,
    });
    if (!ok) return;
    setBusy('deleting');
    try {
      await send('DELETE', `/api/admin/tours/${tour.id}`);
      guard.release();
      toast({
        tone: 'success',
        message: `“${tour.title}” was deleted.`,
        action: {
          label: 'Undo',
          run: async () => {
            try {
              await send('POST', `/api/admin/tours/${tour.id}/restore`);
              toast({ tone: 'success', message: `“${tour.title}” is back.` });
              router.refresh();
            } catch (error) {
              toast({ tone: 'error', message: (error as Error).message });
            }
          },
        },
      });
      router.push('/admin/tours');
      router.refresh();
    } catch (error) {
      setBusy(null);
      toast({ tone: 'error', message: (error as Error).message });
    }
  }

  const priceNumber = Number(digitsOnly(values.price));
  const saveLabel = isNew ? (values.isPublished ? 'Add tour' : 'Save as hidden') : 'Save changes';
  const blockedReason = uploading ? `Waiting for ${uploading === 1 ? '1 photo' : `${uploading} photos`} to upload…` : null;

  return (
    <form ref={formRef} className="admin-page editor" onSubmit={save} noValidate>
      <div className="editor-top">
        <Link href="/admin/tours" className="back-link">
          <Icon name="arrowLeft" size={17} /> Tours
        </Link>
        <h1 className="admin-head__title">{isNew ? 'Add a tour' : 'Edit tour'}</h1>
        {!isNew ? (
          <p className="admin-head__sub">
            {tour.isPublished ? (
              <>
                Live on the website.{' '}
                <a href={tourPath(tour.slug)} target="_blank" rel="noopener noreferrer" className="inline-link">
                  View it <Icon name="external" size={14} />
                </a>
              </>
            ) : (
              <>
                Hidden from visitors.{' '}
                <a href={tourPath(tour.slug)} target="_blank" rel="noopener noreferrer" className="inline-link">
                  Preview it <Icon name="external" size={14} />
                </a>
              </>
            )}
          </p>
        ) : null}
      </div>

      <EditorSection title="Basic details" id="sec-basics">
        <div className="form-grid">
          <Field label="Tour name" error={errors.title} hint="For example: Kashmir Valley Escape" className="form-grid__full">
            <input className="input" value={values.title} onChange={(event) => set('title', event.target.value)} maxLength={120} autoComplete="off" />
          </Field>
          <Field label="Places covered" error={errors.destination} hint="For example: Srinagar, Gulmarg & Pahalgam" className="form-grid__full">
            <input className="input" value={values.destination} onChange={(event) => set('destination', event.target.value)} maxLength={120} autoComplete="off" />
          </Field>
          <Field label="Length of the tour" error={errors.durationDays}>
            <div className="input-affix input-affix--suffix">
              <input
                className="input"
                inputMode="numeric"
                value={values.durationDays}
                onChange={(event) => set('durationDays', digitsOnly(event.target.value).slice(0, 2))}
                aria-label="Number of days"
              />
              <span className="input-affix__suffix">days</span>
            </div>
          </Field>
          <Field label="Price per person" error={errors.price} hint={priceNumber > 0 ? `Shown as ${formatPrice(priceNumber)} per person` : 'In rupees, numbers only'}>
            <div className="input-affix input-affix--prefix">
              <span className="input-affix__prefix">₹</span>
              <input className="input" inputMode="numeric" value={values.price} onChange={(event) => set('price', digitsOnly(event.target.value).slice(0, 8))} aria-label="Price per person in rupees" />
            </div>
          </Field>
        </div>
      </EditorSection>

      <EditorSection title="Photos" id="sec-photos" description="Add the photos from your trip. The first one is the cover.">
        <div data-field-error={errors.photos ? true : undefined}>
          <PhotoManager
            items={photos}
            setItems={(next) => {
              setPhotos(next);
              if (errors.photos) setErrors(({ photos: _removed, ...rest }) => rest);
            }}
            error={errors.photos}
          />
        </div>
      </EditorSection>

      <EditorSection title="Description" id="sec-description">
        <div className="form-grid form-grid--single">
          <Field label="Short summary" error={errors.summary} hint="One or two sentences shown on the tour cards." count={{ value: values.summary.trim().length, max: 220 }}>
            <textarea className="input input--short" rows={3} value={values.summary} onChange={(event) => set('summary', event.target.value)} />
          </Field>
          <Field
            label="Full description"
            error={errors.description}
            hint="What the trip is like, day by day if you like, and what is included. Leave an empty line between paragraphs."
            count={values.description.length > 5000 ? { value: values.description.trim().length, max: 6000 } : undefined}
          >
            <textarea className="input input--long" rows={12} value={values.description} onChange={(event) => set('description', event.target.value)} />
          </Field>
        </div>
      </EditorSection>

      <EditorSection title="Departure dates" id="sec-dates" description="The days this tour starts. Past dates hide themselves from the website.">
        <DatesEditor dates={values.dates} onChange={(dates) => set('dates', dates)} durationDays={Number(values.durationDays)} today={today} error={errors.dates} />
      </EditorSection>

      <EditorSection title="On the website" id="sec-visibility">
        <div className="toggles">
          <Toggle
            checked={values.isPublished}
            onChange={(value) => set('isPublished', value)}
            label="Show on website"
            description={values.isPublished ? 'Visitors can see and enquire about this tour.' : 'Hidden. Only your team can see it, so you can finish it first.'}
          />
          <Toggle
            checked={values.isFeatured}
            onChange={(value) => set('isFeatured', value)}
            label="Feature on the home page"
            description={values.isFeatured ? 'Shown in “Featured tours” on the home page.' : 'Listed on the Tours page only.'}
          />
        </div>
      </EditorSection>

      {!isNew ? (
        <section className="danger-zone" aria-labelledby="danger-title">
          <div>
            <h2 id="danger-title" className="danger-zone__title">
              Delete this tour
            </h2>
            <p className="danger-zone__text">Removes it from the website. You can restore it for 30 days.</p>
          </div>
          <button type="button" className="btn btn--danger-quiet" onClick={remove} disabled={busy !== null}>
            <Icon name="trash" size={17} /> Delete tour
          </button>
        </section>
      ) : null}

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
            ) : blockedReason ? (
              <span>
                <span className="spinner" aria-hidden="true" /> {blockedReason}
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
            <Link href="/admin/tours" className="btn btn--quiet">
              Cancel
            </Link>
            <button type="submit" className="btn btn--primary" disabled={busy !== null || (!isNew && !dirty)} aria-disabled={uploading > 0 ? true : undefined}>
              {busy === 'saving' ? (
                <>
                  <span className="spinner" aria-hidden="true" /> Saving…
                </>
              ) : (
                saveLabel
              )}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
