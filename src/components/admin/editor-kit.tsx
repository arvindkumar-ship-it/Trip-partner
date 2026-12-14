'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { addDays, formatDate, formatRange } from '@/lib/dates';
import { Icon } from '../Icon';
import { NAVIGATION_BLOCKED } from '../NavigationProgress';
import { useFeedback } from './Feedback';

/** On/off switch with a label and a line explaining what each position means. */
export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (value: boolean) => void; label: string; description: ReactNode }) {
  return (
    <label className="toggle">
      <input type="checkbox" role="switch" className="toggle__input" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span className="toggle__track" aria-hidden="true">
        <span className="toggle__thumb" />
      </span>
      <span className="toggle__text">
        <span className="toggle__label">{label}</span>
        <span className="toggle__description">{description}</span>
      </span>
    </label>
  );
}

/**
 * Warns before leaving a page with unsaved changes: closing the tab, the back
 * button inside the panel, or any link in the panel.
 */
export function useUnsavedGuard(dirty: boolean) {
  const router = useRouter();
  const { confirm } = useFeedback();
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;

  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!dirtyRef.current) return;
      event.preventDefault();
      event.returnValue = '';
    };
    const onClick = async (event: MouseEvent) => {
      if (!dirtyRef.current || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as HTMLElement).closest('a');
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return;
      const href = anchor.getAttribute('href');
      if (!href || href.startsWith('#') || href.startsWith('tel:') || href.startsWith('mailto:')) return;
      event.preventDefault();
      event.stopPropagation();
      window.dispatchEvent(new Event(NAVIGATION_BLOCKED));
      const leave = await confirm({
        title: 'Leave without saving?',
        body: 'You have changes on this page that are not saved yet. If you leave now, they will be lost.',
        confirmLabel: 'Leave and lose changes',
        cancelLabel: 'Stay on this page',
        danger: true,
      });
      if (leave) {
        dirtyRef.current = false;
        if (href.startsWith('/')) router.push(href);
        else window.location.href = href;
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, [confirm, router]);

  return { release: () => (dirtyRef.current = false) };
}

/** Departure dates as a list of chips, each showing the full trip range. */
export function DatesEditor({ dates, onChange, durationDays, today, error }: { dates: string[]; onChange: (dates: string[]) => void; durationDays: number; today: string; error?: string }) {
  const [draft, setDraft] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const past = dates.filter((date) => date < today);
  const days = Number.isInteger(durationDays) && durationDays > 0 ? durationDays : 1;

  function add() {
    if (!draft) {
      setNote('Pick a date first, then press Add date.');
      return;
    }
    if (dates.includes(draft)) {
      setNote(`${formatDate(draft)} is already in the list.`);
      return;
    }
    onChange([...dates, draft].sort());
    setNote(draft < today ? `${formatDate(draft)} is in the past, so visitors will not see it.` : null);
    setDraft('');
  }

  return (
    <div className="dates">
      <div className="dates__add">
        <label className="field dates__picker">
          <span className="field__label">Add a departure date</span>
          <input
            className="input"
            type="date"
            value={draft}
            min={today}
            onChange={(event) => {
              setDraft(event.target.value);
              setNote(null);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                add();
              }
            }}
          />
        </label>
        <button type="button" className="btn" onClick={add}>
          <Icon name="plus" size={17} /> Add date
        </button>
      </div>
      {note ? <p className="field__hint dates__note">{note}</p> : null}

      {dates.length ? (
        <ul className="date-chips">
          {dates.map((date) => (
            <li key={date} className={`date-chip${date < today ? ' date-chip--past' : ''}`}>
              <span className="date-chip__text">
                <span className="date-chip__range">{formatRange(date, addDays(date, days - 1))}</span>
                {date < today ? <span className="date-chip__tag">Past, not shown</span> : null}
              </span>
              <button type="button" className="date-chip__remove" onClick={() => onChange(dates.filter((value) => value !== date))}>
                <Icon name="x" size={16} />
                <span className="visually-hidden">Remove {formatDate(date)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="dates__empty">No dates yet. Visitors will see “Dates on request” and can still send an enquiry.</p>
      )}
      {past.length ? (
        <button type="button" className="btn btn--sm btn--quiet dates__clear" onClick={() => onChange(dates.filter((date) => date >= today))}>
          Remove {past.length === 1 ? 'the past date' : `${past.length} past dates`}
        </button>
      ) : null}
      {error ? (
        <p className="field__error">
          <Icon name="alert" size={16} /> <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}

export function EditorSection({ title, description, children, id }: { title: string; description?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section className="editor-section" aria-labelledby={id}>
      <div className="editor-section__head">
        <h2 className="editor-section__title" id={id}>
          {title}
        </h2>
        {description ? <p className="editor-section__description">{description}</p> : null}
      </div>
      <div className="editor-section__body">{children}</div>
    </section>
  );
}
