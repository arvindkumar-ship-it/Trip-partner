import type { Metadata } from 'next';
import { TourEditor } from '@/components/admin/TourEditor';
import { todayIso } from '@/lib/dates';

export const metadata: Metadata = { title: 'Add a tour' };

export default function NewTourPage() {
  return <TourEditor tour={null} today={todayIso()} />;
}
