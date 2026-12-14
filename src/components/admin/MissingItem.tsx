import Link from 'next/link';
import { Icon } from '../Icon';

export function MissingItem({ kind, backHref, backLabel }: { kind: string; backHref: string; backLabel: string }) {
  return (
    <div className="admin-page">
      <div className="admin-empty">
        <span className="admin-empty__icon">
          <Icon name="info" size={26} />
        </span>
        <h1>This {kind} is not here any more</h1>
        <p>It may have been deleted, possibly by someone else on the team. Deleted items can be restored for 30 days from the list page.</p>
        <Link href={backHref} className="btn btn--primary">
          {backLabel}
        </Link>
      </div>
    </div>
  );
}
