import type { Metadata } from 'next';
import { OffersAdminList } from '@/components/admin/OffersAdminList';
import { adminOffers } from '@/lib/content';
import { todayIso } from '@/lib/dates';

export const metadata: Metadata = { title: 'Offers' };

export default function AdminOffersPage() {
  const { offers, deleted } = adminOffers();
  return <OffersAdminList offers={offers} deleted={deleted} today={todayIso()} />;
}
