import './site.css';
import type { Metadata } from 'next';
import { NotFoundContent } from '@/components/site/NotFoundContent';
import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader } from '@/components/site/SiteHeader';
import { publicOffers, siteSettings } from '@/lib/content';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Page not found', robots: { index: false } };

/** Any address that matches nothing: shown with the normal header and footer. */
export default async function NotFound() {
  const settings = await siteSettings();
  return (
    <>
      <SiteHeader companyName={settings.company_name} phone={settings.phone} offerCount={(await publicOffers()).length} />
      <main id="main" className="site-main">
        <NotFoundContent />
      </main>
      <SiteFooter settings={settings} />
    </>
  );
}
