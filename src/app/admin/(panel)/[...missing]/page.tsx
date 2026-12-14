import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/Icon';

export const metadata: Metadata = { title: 'Page not found' };

/** A mistyped address inside the control panel stays inside the control panel. */
export default function PanelNotFound() {
  return (
    <div className="admin-page">
      <div className="admin-empty">
        <span className="admin-empty__icon">
          <Icon name="compass" size={26} />
        </span>
        <h1>This page does not exist</h1>
        <p>The address may be mistyped. Everything in the control panel is in the menu: Tours, Offers, Enquiries and Settings.</p>
        <Link href="/admin/tours" className="btn btn--primary">
          Go to tours
        </Link>
      </div>
    </div>
  );
}
