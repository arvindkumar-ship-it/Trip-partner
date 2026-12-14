import type { Metadata } from 'next';
import { EnquiriesList } from '@/components/admin/EnquiriesList';
import { adminEnquiries, siteSettings } from '@/lib/content';

export const metadata: Metadata = { title: 'Enquiries' };

export default async function AdminEnquiriesPage() {
  return <EnquiriesList enquiries={await adminEnquiries()} companyName={(await siteSettings()).company_name} />;
}
