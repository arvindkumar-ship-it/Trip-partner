import type { Metadata } from 'next';
import { TourEditor } from '@/components/admin/TourEditor';
import { MissingItem } from '@/components/admin/MissingItem';
import { adminTour } from '@/lib/content';
import { todayIso } from '@/lib/dates';

export const metadata: Metadata = { title: 'Edit tour' };

export default async function EditTourPage({ params }: { params: Promise<{ id: string }> }) {
  const tour = await adminTour(Number((await params).id));
  if (!tour) return <MissingItem kind="tour" backHref="/admin/tours" backLabel="Back to tours" />;
  return <TourEditor key={tour.id} tour={tour} today={todayIso()} />;
}
