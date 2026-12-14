'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AE, AU, BD, BH, CA, DE, FR, GB, IN, KW, LK, MY, NP, NZ, OM, QA, SA, SG, US } from 'country-flag-icons/react/3x2';
import { COUNTRIES, type Country } from '@/lib/countries';
import { Icon } from '../Icon';

const FLAGS: Record<string, typeof IN> = { AE, AU, BD, BH, CA, DE, FR, GB, IN, KW, LK, MY, NP, NZ, OM, QA, SA, SG, US };

function Flag({ iso }: { iso: string }) {
  const Svg = FLAGS[iso];
  return Svg ? <Svg className="phone-flag" aria-hidden="true" /> : null;
}

/**
 * Phone number in two parts: a small country box (flag + code) and the number
 * itself. The number box takes only digits and stops at the length that
 * country's numbers have, so a 10-digit Indian number cannot become 11.
 */
export function PhoneField({
  country,
  onCountry,
  value,
  onChange,
  error,
}: {
  country: Country;
  onCountry: (country: Country) => void;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const numberRef = useRef<HTMLInputElement>(null);
  const search = useRef<HTMLInputElement>(null);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^\+/, '');
    if (!q) return COUNTRIES;
    return COUNTRIES.filter((item) => item.name.toLowerCase().includes(q) || item.dial.startsWith(q) || item.iso.toLowerCase() === q);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    search.current?.focus();
    const onDown = (event: PointerEvent) => !root.current?.contains(event.target as Node) && setOpen(false);
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function pick(next: Country) {
    onCountry(next);
    onChange(value.replace(/\D/g, '').slice(0, next.max));
    setOpen(false);
    setQuery('');
    requestAnimationFrame(() => numberRef.current?.focus());
  }

  const digits = value.replace(/\D/g, '');
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;

  return (
    <div className="field form-grid__full phone-field" data-field-error={error ? true : undefined} ref={root}>
      <label className="field__label" htmlFor={`${id}-number`}>
        Phone number
      </label>
      <div className={`phone${error ? ' phone--invalid' : ''}`}>
        <button
          type="button"
          className="phone__country"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={`Country code: ${country.name} +${country.dial}. Change country`}
          onClick={() => setOpen((value) => !value)}
        >
          <Flag iso={country.iso} />
          <span className="phone__dial">+{country.dial}</span>
          <Icon name="chevronDown" size={15} />
        </button>
        <input
          ref={numberRef}
          id={`${id}-number`}
          className="phone__number"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          placeholder={country.example}
          value={digits}
          maxLength={country.max}
          onChange={(event) => onChange(event.target.value.replace(/\D/g, '').slice(0, country.max))}
          onPaste={(event) => {
            // A pasted "+91 98765 43210" or "098765 43210" keeps only the national number.
            const pasted = event.clipboardData.getData('text').replace(/\D/g, '');
            if (pasted.length > country.max) {
              event.preventDefault();
              let rest = pasted;
              if (rest.startsWith(country.dial) && rest.length - country.dial.length <= country.max) rest = rest.slice(country.dial.length);
              else if (rest.startsWith('0')) rest = rest.replace(/^0+/, '');
              onChange(rest.slice(-country.max));
            }
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${hintId} ${errorId}` : hintId}
        />
        <span className="phone__count" aria-hidden="true">
          {digits.length}/{country.max}
        </span>
      </div>
      <p className="field__hint" id={hintId}>
        {country.min === country.max ? `${country.max}-digit number, without +${country.dial} or 0 in front.` : `${country.min}–${country.max} digits, without +${country.dial} or 0 in front.`}
      </p>
      {error ? (
        <p className="field__error" id={errorId}>
          <Icon name="alert" size={16} />
          <span>{error}</span>
        </p>
      ) : null}

      {open ? (
        <div className="phone__menu">
          <input
            ref={search}
            className="input phone__search"
            placeholder="Search country or code"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && list[0]) {
                event.preventDefault();
                pick(list[0]);
              }
            }}
            aria-label="Search country"
          />
          <ul className="phone__list" role="listbox" aria-label="Country">
            {list.map((item) => (
              <li key={item.iso} role="option" aria-selected={item.iso === country.iso}>
                <button type="button" className="phone__option" onClick={() => pick(item)}>
                  <Flag iso={item.iso} />
                  <span className="phone__option-name">{item.name}</span>
                  <span className="phone__option-dial">+{item.dial}</span>
                  {item.iso === country.iso ? <Icon name="check" size={16} /> : null}
                </button>
              </li>
            ))}
            {list.length === 0 ? <li className="phone__empty">No country matches “{query}”.</li> : null}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
