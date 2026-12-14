import type { Metadata } from 'next';
import { MissingItem } from '@/components/admin/MissingItem';
import { OfferEditor } from '@/components/admin/OfferEditor';
import { adminOffer, tourOptions } from '@/lib/content';
import { todayIso } from '@/lib/dates';

export const metadata: Metadata = { title: 'Edit offer' };

export default async function EditOfferPage({ params }: { params: Promise<{ id: string }> }) {
  const offer = await adminOffer(Number((await params).id));
  if (!offer) return <MissingItem kind="offer" backHref="/admin/offers" backLabel="Back to offers" />;
  return <OfferEditor key={offer.id} offer={offer} tours={await tourOptions()} today={todayIso()} />;
}
