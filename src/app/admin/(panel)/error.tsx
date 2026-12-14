'use client';

import { PageProblem } from '@/components/PageProblem';

export default function PanelError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="admin-page">
      <PageProblem error={error} reset={reset} home={{ href: '/admin/tours', label: 'Back to tours' }} />
    </div>
  );
}
