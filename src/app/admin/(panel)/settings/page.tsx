import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { SettingsForms } from '@/components/admin/SettingsForms';
import { currentUser } from '@/lib/auth';
import { siteSettings } from '@/lib/content';
import { teamMembers } from '@/lib/team';

export const metadata: Metadata = { title: 'Settings' };

export default async function AdminSettingsPage() {
  const user = await currentUser();
  if (!user) redirect('/admin/login');
  return <SettingsForms settings={await siteSettings()} members={await teamMembers()} me={{ id: user.id, email: user.email, role: user.role }} />;
}
