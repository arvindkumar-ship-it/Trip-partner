import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/admin/LoginForm';
import { BrandMark } from '@/components/site/BrandMark';
import { currentUser } from '@/lib/auth';
import { siteSettings } from '@/lib/content';

export const metadata: Metadata = { title: 'Sign in' };

export default async function LoginPage() {
  if (await currentUser()) redirect('/admin/tours');
  const settings = await siteSettings();
  return (
    <main className="login">
      <div className="login__card">
        <div className="login__brand">
          <BrandMark size={36} />
          <div>
            <p className="login__company">{settings.company_name}</p>
            <h1 className="login__title">Sign in to the control panel</h1>
          </div>
        </div>
        <LoginForm />
        <p className="login__help">
          <Link href="/admin/forgot" className="inline-link">
            Forgot your password?
          </Link>
        </p>
      </div>
      <Link href="/" className="login__back">
        ← Back to the website
      </Link>
    </main>
  );
}
