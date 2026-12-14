import type { Metadata } from 'next';
import Link from 'next/link';
import { ResetForm } from '@/components/admin/ResetForm';
import { BrandMark } from '@/components/site/BrandMark';
import { siteSettings } from '@/lib/content';
import { resetLinkEmail } from '@/lib/password-reset';

export const metadata: Metadata = { title: 'Set a new password' };

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const token = (await searchParams).token ?? '';
  const email = await resetLinkEmail(token);
  const settings = await siteSettings();
  return (
    <main className="login">
      <div className="login__card">
        <div className="login__brand">
          <BrandMark size={36} />
          <div>
            <p className="login__company">{settings.company_name}</p>
            <h1 className="login__title">{email ? 'Set a new password' : 'This link cannot be used'}</h1>
          </div>
        </div>
        {email ? (
          <ResetForm token={token} email={email} />
        ) : (
          <div className="login__form">
            <p className="login__steps">The link has expired, was already used, or was not copied in full. Reset links work once, for 30 minutes.</p>
            <Link href="/admin/forgot" className="btn btn--primary btn--lg btn--block">
              Get a new link
            </Link>
            <Link href="/admin/login" className="btn btn--quiet btn--block">
              Back to sign in
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
