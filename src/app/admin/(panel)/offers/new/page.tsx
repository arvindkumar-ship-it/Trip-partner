import type { Metadata } from 'next';
import { OfferEditor } from '@/components/admin/OfferEditor';
import { tourOptions } from '@/lib/content';
import { todayIso } from '@/lib/dates';

export const metadata: Metadata = { title: 'Add an offer' };

export default async function NewOfferPage() {
  return <OfferEditor offer={null} tours={await tourOptions()} today={todayIso()} />;
}
