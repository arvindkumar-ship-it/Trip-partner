'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

export const NAVIGATION_BLOCKED = 'app:navigation-blocked';

/**
 * A thin bar along the top of the screen while the next page is on its way,
 * so a tap always shows that something is happening. If the page takes more
 * than a few seconds (slow mobile data, or the server waking up), a small
 * note says so instead of leaving people to wonder whether the tap worked.
 */
export function NavigationProgress() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [state, setState] = useState<'idle' | 'loading' | 'slow'>('idle');
  const timers = useRef<number[]>([]);

  const clear = () => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  };

  // The new page has arrived.
  useEffect(() => {
    clear();
    setState('idle');
  }, [pathname, search]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as HTMLElement).closest('a');
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return;
      const href = anchor.getAttribute('href');
      if (!href || href.startsWith('#') || href.startsWith('tel:') || href.startsWith('mailto:')) return;
      let url: URL;
      try {
        url = new URL(href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      clear();
      setState('loading');
      timers.current.push(window.setTimeout(() => setState('slow'), 4000));
      // Never leave the bar spinning forever if a navigation is abandoned.
      timers.current.push(window.setTimeout(() => setState('idle'), 45000));
    };
    // The "unsaved changes" check stops a click before it leaves the page; it says so with this event.
    const onBlocked = () => {
      clear();
      setState('idle');
    };
    window.addEventListener('click', onClick, true);
    window.addEventListener(NAVIGATION_BLOCKED, onBlocked);
    return () => {
      window.removeEventListener('click', onClick, true);
      window.removeEventListener(NAVIGATION_BLOCKED, onBlocked);
      clear();
    };
  }, []);

  if (state === 'idle') return null;
  return (
    <>
      <div className="nav-progress" aria-hidden="true">
        <span />
      </div>
      {state === 'slow' ? (
        <div className="nav-slow" role="status">
          <span className="spinner" aria-hidden="true" /> Taking a little longer than usual. Please wait, the page is on its way.
        </div>
      ) : null}
    </>
  );
}
