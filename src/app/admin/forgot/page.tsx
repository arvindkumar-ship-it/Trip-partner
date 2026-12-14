import type { Metadata } from 'next';
import Link from 'next/link';
import { ForgotForm } from '@/components/admin/ForgotForm';
import { BrandMark } from '@/components/site/BrandMark';
import { siteSettings } from '@/lib/content';

export const metadata: Metadata = { title: 'Forgot password' };

export default async function ForgotPage() {
  const settings = await siteSettings();
  return (
    <main className="login">
      <div className="login__card">
        <div className="login__brand">
          <BrandMark size={36} />
          <div>
            <p className="login__company">{settings.company_name}</p>
            <h1 className="login__title">Forgot your password?</h1>
          </div>
        </div>
        <p className="login__steps">Enter the email you sign in with. We will create a link to set a new password.</p>
        <ForgotForm />
      </div>
      <Link href="/" className="login__back">
        ← Back to the website
      </Link>
    </main>
  );
}
