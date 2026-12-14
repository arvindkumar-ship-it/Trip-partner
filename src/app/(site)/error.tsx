'use client';

import { PageProblem } from '@/components/PageProblem';

export default function SiteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="page">
      <PageProblem error={error} reset={reset} home={{ href: '/', label: 'Go to the home page' }} />
    </div>
  );
}
