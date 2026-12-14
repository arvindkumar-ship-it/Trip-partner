'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Icon } from '../Icon';
import { BrandMark } from './BrandMark';

const NAV = [
  { href: '/tours', label: 'Tours' },
  { href: '/offers', label: 'Offers' },
  { href: '/contact', label: 'Contact' },
];

export function SiteHeader({ companyName, phone, offerCount }: { companyName: string; phone: string; offerCount: number }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="site-header">
      <div className="site-header__inner">
        <Link href="/" className="brand" aria-label={`${companyName}, home`}>
          <BrandMark />
          <span className="brand__name">{companyName}</span>
        </Link>

        <nav className="site-nav" aria-label="Main">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="site-nav__link" aria-current={isActive(item.href) ? 'page' : undefined}>
              {item.label}
              {item.href === '/offers' && offerCount > 0 ? <span className="site-nav__count">{offerCount}</span> : null}
            </Link>
          ))}
        </nav>

        <div className="site-header__actions">
          <a className="site-header__phone" href={`tel:${phone.replace(/[^\d+]/g, '')}`}>
            <Icon name="phone" size={18} />
            <span>{phone}</span>
          </a>
          <Link href="/contact" className="btn btn--primary btn--sm site-header__cta">
            Plan a trip
          </Link>
          <button
            type="button"
            className="site-header__menu"
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((value) => !value)}
          >
            <Icon name={open ? 'x' : 'menu'} size={22} />
            <span className="visually-hidden">{open ? 'Close menu' : 'Open menu'}</span>
          </button>
        </div>
      </div>

      <div id="mobile-menu" className="mobile-menu" data-open={open} hidden={!open}>
        <nav aria-label="Main">
          <Link href="/" className="mobile-menu__link" aria-current={pathname === '/' ? 'page' : undefined}>
            Home
          </Link>
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="mobile-menu__link" aria-current={isActive(item.href) ? 'page' : undefined}>
              {item.label}
              {item.href === '/offers' && offerCount > 0 ? <span className="site-nav__count">{offerCount}</span> : null}
            </Link>
          ))}
        </nav>
        <div className="mobile-menu__footer">
          <a className="btn btn--block" href={`tel:${phone.replace(/[^\d+]/g, '')}`}>
            <Icon name="phone" size={18} /> Call {phone}
          </a>
          <Link href="/contact" className="btn btn--primary btn--block">
            Plan a trip with us
          </Link>
        </div>
      </div>
    </header>
  );
}
