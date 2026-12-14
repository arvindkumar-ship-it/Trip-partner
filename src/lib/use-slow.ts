'use client';

import { useEffect, useState } from 'react';

/**
 * True once something has been busy for a few seconds, so the screen can say
 * "still working, please wait" instead of looking stuck on a slow connection.
 */
export function useSlow(busy: boolean, afterMs = 5000): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!busy) {
      setSlow(false);
      return;
    }
    const timer = window.setTimeout(() => setSlow(true), afterMs);
    return () => window.clearTimeout(timer);
  }, [busy, afterMs]);
  return slow;
}
