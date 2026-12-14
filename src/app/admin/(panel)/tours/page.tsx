import type { Metadata } from 'next';
import { ToursAdminList } from '@/components/admin/ToursAdminList';
import { adminTours } from '@/lib/content';
import { todayIso } from '@/lib/dates';

export const metadata: Metadata = { title: 'Tours' };

export default function AdminToursPage() {
  const { tours, deleted } = adminTours();
  return <ToursAdminList tours={tours} deleted={deleted} today={todayIso()} />;
}
