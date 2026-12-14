import '../site.css';
import '../admin.css';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { siteSettings } from '@/lib/content';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: { default: 'Control panel', template: `%s · ${(await siteSettings()).company_name} control panel` }, robots: { index: false, follow: false } };
}

export default async function AdminRootLayout({ children }: { children: ReactNode }) {
  return children;
}
