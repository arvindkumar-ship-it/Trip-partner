'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { send } from '@/lib/client-api';
import { Icon, type IconName } from '../Icon';
import { BrandMark } from '../site/BrandMark';
import { FeedbackProvider } from './Feedback';

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: '/admin/tours', label: 'Tours', icon: 'compass' },
  { href: '/admin/offers', label: 'Offers', icon: 'tag' },
  { href: '/admin/enquiries', label: 'Enquiries', icon: 'inbox' },
  { href: '/admin/settings', label: 'Settings', icon: 'gear' },
];

export function AdminShell({ companyName, userName, newEnquiries, children }: { companyName: string; userName: string; newEnquiries: number; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const inEditor = /^\/admin\/(tours|offers)\/(new|\d+)/.test(pathname);
  const active = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  async function signOut() {
    setSigningOut(true);
    try {
      await send('POST', '/api/auth/logout');
    } finally {
      router.replace('/admin/login');
      router.refresh();
    }
  }

  const badge = (href: string) =>
    href === '/admin/enquiries' && newEnquiries > 0 ? (
      <span className="nav-badge" aria-label={`${newEnquiries} new`}>
        {newEnquiries > 99 ? '99+' : newEnquiries}
      </span>
    ) : null;

  return (
    <FeedbackProvider>
      <div className={`admin${inEditor ? ' admin--editor' : ''}`}>
        <header className="admin-top">
          <div className="admin-top__inner">
            <Link href="/admin/tours" className="admin-brand">
              <BrandMark size={28} />
              <span className="admin-brand__text">
                <span className="admin-brand__name">{companyName}</span>
                <span className="admin-brand__sub">Control panel</span>
              </span>
            </Link>
            <nav className="admin-nav" aria-label="Control panel">
              {NAV.map((item) => (
                <Link key={item.href} href={item.href} className="admin-nav__link" aria-current={active(item.href) ? 'page' : undefined}>
                  {item.label}
                  {badge(item.href)}
                </Link>
              ))}
            </nav>
            <div className="admin-top__actions">
              <a href="/" target="_blank" rel="noopener noreferrer" className="btn btn--quiet btn--sm admin-top__site">
                <Icon name="external" size={17} />
                <span>View website</span>
              </a>
              <button type="button" className="btn btn--quiet btn--sm admin-top__signout" onClick={signOut} disabled={signingOut} title={`Signed in as ${userName}`}>
                <Icon name="logout" size={17} />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </header>

        <main className="admin-main" id="main">
          {children}
        </main>

        <nav className="admin-tabs" aria-label="Control panel">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="admin-tabs__link" aria-current={active(item.href) ? 'page' : undefined}>
              <span className="admin-tabs__icon">
                <Icon name={item.icon} size={22} />
                {badge(item.href)}
              </span>
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
      </div>
    </FeedbackProvider>
  );
}
