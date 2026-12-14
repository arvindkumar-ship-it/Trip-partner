'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Icon } from './Icon';

/**
 * Shown instead of a broken page when something fails while loading it.
 * Says what happened in plain words and offers a way forward.
 */
export function PageProblem({ error, reset, home }: { error: Error & { digest?: string }; reset: () => void; home: { href: string; label: string } }) {
  const [offline, setOffline] = useState(false);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    console.error(error);
    setOffline(typeof navigator !== 'undefined' && navigator.onLine === false);
    const back = () => setOffline(false);
    window.addEventListener('online', back);
    return () => window.removeEventListener('online', back);
  }, [error]);

  return (
    <div className="problem" role="alert">
      <span className="problem__icon">
        <Icon name={offline ? 'info' : 'alert'} size={26} />
      </span>
      <h1>{offline ? 'You seem to be offline' : 'This page did not load'}</h1>
      <p>
        {offline
          ? 'Your phone or computer lost its internet connection. Once it is back, press Try again.'
          : 'Something went wrong on our side while opening it. Nothing you did caused this, and nothing was lost. Please try again in a moment.'}
      </p>
      <div className="problem__actions">
        <button
          type="button"
          className="btn btn--primary"
          disabled={retrying}
          onClick={() => {
            setRetrying(true);
            reset();
            window.setTimeout(() => setRetrying(false), 1500);
          }}
        >
          {retrying ? (
            <>
              <span className="spinner" aria-hidden="true" /> Trying again…
            </>
          ) : (
            'Try again'
          )}
        </button>
        <Link href={home.href} className="btn">
          {home.label}
        </Link>
      </div>
    </div>
  );
}
