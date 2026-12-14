'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from '../Icon';

/* ---------------------------------------------------------------------------
 * Toasts: short confirmations after an action, with an optional Undo.
 * They live in the panel layout, so they survive moving between pages.
 * ------------------------------------------------------------------------- */

type Toast = { id: number; message: string; tone: 'success' | 'error' | 'info'; action?: { label: string; run: () => void | Promise<void> }; link?: { label: string; href: string } };
type ToastInput = Omit<Toast, 'id'> & { duration?: number };

type ConfirmOptions = { title: string; body: ReactNode; confirmLabel: string; danger?: boolean; cancelLabel?: string };

const FeedbackContext = createContext<{ toast: (toast: ToastInput) => void; confirm: (options: ConfirmOptions) => Promise<boolean> } | null>(null);

export function useFeedback() {
  const value = useContext(FeedbackContext);
  if (!value) throw new Error('useFeedback must be used inside FeedbackProvider');
  return value;
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [pending, setPending] = useState<(ConfirmOptions & { resolve: (ok: boolean) => void }) | null>(null);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, number>());

  const dismiss = useCallback((id: number) => {
    setToasts((list) => list.filter((toast) => toast.id !== id));
    window.clearTimeout(timers.current.get(id));
    timers.current.delete(id);
  }, []);

  const toast = useCallback(
    ({ duration, ...input }: ToastInput) => {
      const id = nextId.current++;
      setToasts((list) => [...list.slice(-2), { ...input, id }]);
      const ms = duration ?? (input.action ? 8000 : input.tone === 'error' ? 8000 : 5000);
      timers.current.set(id, window.setTimeout(() => dismiss(id), ms));
    },
    [dismiss],
  );

  const confirm = useCallback((options: ConfirmOptions) => new Promise<boolean>((resolve) => setPending({ ...options, resolve })), []);

  return (
    <FeedbackContext.Provider value={{ toast, confirm }}>
      {children}
      <div className="toasts" aria-live="polite" aria-atomic="false">
        {toasts.map((item) => (
          <div key={item.id} className={`toast toast--${item.tone}`} role={item.tone === 'error' ? 'alert' : 'status'}>
            <Icon name={item.tone === 'error' ? 'alert' : item.tone === 'success' ? 'check' : 'info'} size={18} />
            <span className="toast__message">{item.message}</span>
            {item.link ? (
              <a className="toast__action" href={item.link.href} target="_blank" rel="noopener noreferrer">
                {item.link.label}
              </a>
            ) : null}
            {item.action ? (
              <button
                type="button"
                className="toast__action"
                onClick={async () => {
                  dismiss(item.id);
                  await item.action!.run();
                }}
              >
                {item.action.label}
              </button>
            ) : null}
            <button type="button" className="toast__close" onClick={() => dismiss(item.id)}>
              <Icon name="x" size={16} />
              <span className="visually-hidden">Dismiss</span>
            </button>
          </div>
        ))}
      </div>
      {pending ? (
        <ConfirmDialog
          {...pending}
          onDone={(ok) => {
            pending.resolve(ok);
            setPending(null);
          }}
        />
      ) : null}
    </FeedbackContext.Provider>
  );
}

function ConfirmDialog({ title, body, confirmLabel, cancelLabel = 'Cancel', danger, onDone }: ConfirmOptions & { onDone: (ok: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const answered = useRef(false);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const finish = (ok: boolean) => {
    if (answered.current) return;
    answered.current = true;
    ref.current?.close();
    onDone(ok);
  };
  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby="confirm-title"
      onClose={() => finish(false)}
      onClick={(event) => event.target === event.currentTarget && finish(false)}
    >
      <div className="dialog__body">
        <h2 id="confirm-title" className="dialog__title">
          {title}
        </h2>
        <div className="dialog__text">{body}</div>
      </div>
      <div className="dialog__actions">
        {/* Cancel takes focus first, so pressing Enter by habit never deletes anything. */}
        <button type="button" className="btn" onClick={() => finish(false)} autoFocus>
          {cancelLabel}
        </button>
        <button type="button" className={`btn ${danger ? 'btn--danger' : 'btn--primary'}`} onClick={() => finish(true)}>
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
