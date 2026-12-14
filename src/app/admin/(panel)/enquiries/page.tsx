import type { Metadata } from 'next';
import { EnquiriesList } from '@/components/admin/EnquiriesList';
import { adminEnquiries, siteSettings } from '@/lib/content';

export const metadata: Metadata = { title: 'Enquiries' };

export default function AdminEnquiriesPage() {
  return <EnquiriesList enquiries={adminEnquiries()} companyName={siteSettings().company_name} />;
}
