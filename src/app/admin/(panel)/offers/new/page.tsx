import type { Metadata } from 'next';
import { OfferEditor } from '@/components/admin/OfferEditor';
import { tourOptions } from '@/lib/content';
import { todayIso } from '@/lib/dates';

export const metadata: Metadata = { title: 'Add an offer' };

export default function NewOfferPage() {
  return <OfferEditor offer={null} tours={tourOptions()} today={todayIso()} />;
}
