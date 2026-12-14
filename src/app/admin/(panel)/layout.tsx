import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { currentUser } from '@/lib/auth';
import { newEnquiryCount, siteSettings } from '@/lib/content';

export const dynamic = 'force-dynamic';

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const user = await currentUser();
  if (!user) redirect('/admin/login');
  return (
    <AdminShell companyName={(await siteSettings()).company_name} userName={user.name} newEnquiries={await newEnquiryCount()}>
      {children}
    </AdminShell>
  );
}
