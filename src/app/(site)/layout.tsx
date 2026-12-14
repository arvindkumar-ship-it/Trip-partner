import '../site.css';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader } from '@/components/site/SiteHeader';
import { publicOffers, siteSettings } from '@/lib/content';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await siteSettings();
  return {
    title: { default: `${settings.company_name}: ${settings.tagline}`, template: `%s · ${settings.company_name}` },
    description: settings.tagline,
    openGraph: { siteName: settings.company_name, type: 'website', locale: 'en_IN' },
  };
}

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const settings = await siteSettings();
  const offerCount = (await publicOffers()).length;
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <SiteHeader companyName={settings.company_name} phone={settings.phone} offerCount={offerCount} />
      <main id="main" className="site-main">
        {children}
      </main>
      <SiteFooter settings={settings} />
    </>
  );
}
