'use client';

import { useMemo, useRef, useState, type FormEvent } from 'react';
import { RequestError, send } from '@/lib/client-api';
import { DEFAULT_COUNTRY, formatPhone, phoneProblem, type Country } from '@/lib/countries';
import { useSlow } from '@/lib/use-slow';
import { Field, focusFirstError } from '../Field';
import { Icon } from '../Icon';
import { PhoneField } from './PhoneField';

type TourOption = { id: number; title: string };

function nextMonths(count: number) {
  const now = new Date();
  const label = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' });
  return Array.from({ length: count }, (_, index) => label.format(new Date(now.getFullYear(), now.getMonth() + index, 1)));
}

export function EnquiryForm({
  tours,
  fixedTour,
  defaultTourId,
  submitLabel = 'Send enquiry',
}: {
  tours?: TourOption[];
  fixedTour?: TourOption;
  defaultTourId?: number;
  submitLabel?: string;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const months = useMemo(() => nextMonths(12), []);
  const [values, setValues] = useState({
    name: '',
    phone: '',
    email: '',
    tourId: fixedTour ? String(fixedTour.id) : defaultTourId ? String(defaultTourId) : '',
    travelMonth: '',
    travellers: '',
    message: '',
    website: '',
  });
  const [country, setCountry] = useState<Country>(DEFAULT_COUNTRY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [formError, setFormError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState({ name: '', phone: '' });
  const slow = useSlow(status === 'sending');

  const update = (key: keyof typeof values) => (event: { target: { value: string } }) => {
    setValues((current) => ({ ...current, [key]: event.target.value }));
    if (errors[key]) setErrors(({ [key]: _removed, ...rest }) => rest);
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (status === 'sending') return;
    const local: Record<string, string> = {};
    if (values.name.trim().length < 2) local.name = 'Please add your name.';
    const phoneError = phoneProblem(country, values.phone);
    if (phoneError) local.phone = phoneError;
    if (values.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.email.trim())) local.email = 'Please check the email address, or leave it empty.';
    if (Object.keys(local).length) {
      setErrors(local);
      setFormError(null);
      focusFirstError(formRef.current);
      return;
    }

    setStatus('sending');
    setFormError(null);
    try {
      await send('POST', '/api/enquiries', {
        ...values,
        phone: formatPhone(country, values.phone),
        phoneCountry: country.iso,
        tourId: values.tourId ? Number(values.tourId) : null,
        travellers: values.travellers ? Number(values.travellers) : null,
      });
      setSentTo({ name: values.name.trim().split(/\s+/)[0] ?? '', phone: formatPhone(country, values.phone) });
      setStatus('sent');
    } catch (error) {
      setStatus('idle');
      if (error instanceof RequestError && Object.keys(error.fields).length) {
        setErrors(error.fields);
        focusFirstError(formRef.current);
      } else {
        setFormError((error as Error).message);
      }
    }
  }

  if (status === 'sent') {
    return (
      <div className="enquiry-sent" role="status">
        <span className="enquiry-sent__icon">
          <Icon name="check" size={24} />
        </span>
        <h3>Thank you{sentTo.name ? `, ${sentTo.name}` : ''}. We have your enquiry.</h3>
        <p>Someone from our team will call you on {sentTo.phone} to talk through the details. There is nothing to pay at this stage.</p>
        <button
          type="button"
          className="btn btn--quiet"
          onClick={() => {
            setValues((current) => ({ ...current, message: '', travellers: '', travelMonth: '' }));
            setStatus('idle');
          }}
        >
          Send another enquiry
        </button>
      </div>
    );
  }

  return (
    <form ref={formRef} className="enquiry-form" onSubmit={submit} noValidate>
      <div className="form-grid">
        <Field label="Your name" error={errors.name}>
          <input className="input" name="name" autoComplete="name" value={values.name} onChange={update('name')} maxLength={80} required />
        </Field>
        <Field label="Email" optional error={errors.email}>
          <input className="input" name="email" type="email" inputMode="email" autoComplete="email" value={values.email} onChange={update('email')} maxLength={120} />
        </Field>
        <PhoneField
          country={country}
          onCountry={setCountry}
          value={values.phone}
          onChange={(phone) => update('phone')({ target: { value: phone } })}
          error={errors.phone}
        />

        {fixedTour ? null : tours && tours.length ? (
          <Field label="Tour you are interested in" optional error={errors.tourId} className="form-grid__full">
            <select className="input" name="tourId" value={values.tourId} onChange={update('tourId')}>
              <option value="">Not sure yet, help me choose</option>
              {tours.map((tour) => (
                <option key={tour.id} value={tour.id}>
                  {tour.title}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        <Field label="When do you want to travel?" optional error={errors.travelMonth}>
          <select className="input" name="travelMonth" value={values.travelMonth} onChange={update('travelMonth')}>
            <option value="">Not decided yet</option>
            {months.map((month) => (
              <option key={month} value={month}>
                {month}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Number of travellers" optional error={errors.travellers}>
          <input className="input" name="travellers" type="number" inputMode="numeric" min={1} max={99} value={values.travellers} onChange={update('travellers')} />
        </Field>
        <Field label="Anything we should know?" optional error={errors.message} className="form-grid__full" count={values.message.length > 1600 ? { value: values.message.length, max: 2000 } : undefined}>
          <textarea
            className="input"
            name="message"
            rows={4}
            value={values.message}
            onChange={update('message')}
            placeholder="For example: travelling with parents, need a vegetarian kitchen, flexible on dates."
          />
        </Field>
      </div>

      {/* Hidden from people; bots fill it in. */}
      <div className="hp-field" aria-hidden="true">
        <label>
          Leave this empty
          <input tabIndex={-1} autoComplete="off" name="website" value={values.website} onChange={update('website')} />
        </label>
      </div>

      {formError ? (
        <div className="notice notice--error" role="alert">
          <Icon name="alert" size={18} />
          <span>{formError}</span>
        </div>
      ) : null}

      <div className="enquiry-form__submit">
        <button type="submit" className="btn btn--primary btn--lg" disabled={status === 'sending'}>
          {status === 'sending' ? (
            <>
              <span className="spinner" aria-hidden="true" /> {slow ? 'Still sending…' : 'Sending…'}
            </>
          ) : (
            submitLabel
          )}
        </button>
        <p className="enquiry-form__note" aria-live="polite">
          {slow
            ? 'The connection is slow today. Please keep this page open; your enquiry is on its way.'
            : 'No payment needed. We only use your number to reply to this enquiry.'}
        </p>
      </div>
    </form>
  );
}
