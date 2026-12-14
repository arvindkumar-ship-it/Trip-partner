import Link from 'next/link';
import { phoneDigits, whatsappLink } from '@/lib/format';
import type { SiteSettings } from '@/lib/settings-defaults';
import { Icon } from '../Icon';
import { BrandMark } from './BrandMark';

export function SiteFooter({ settings }: { settings: SiteSettings }) {
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <div className="site-footer__brand">
          <Link href="/" className="brand brand--footer">
            <BrandMark />
            <span className="brand__name">{settings.company_name}</span>
          </Link>
          <p className="site-footer__tagline">{settings.tagline}</p>
        </div>

        <nav className="site-footer__col" aria-label="Footer">
          <h2 className="site-footer__heading">Explore</h2>
          <ul>
            <li>
              <Link href="/tours">All tours</Link>
            </li>
            <li>
              <Link href="/offers">Current offers</Link>
            </li>
            <li>
              <Link href="/contact">Plan a trip</Link>
            </li>
          </ul>
        </nav>

        <div className="site-footer__col">
          <h2 className="site-footer__heading">Talk to us</h2>
          <ul className="site-footer__contact">
            <li>
              <Icon name="phone" size={17} />
              <a href={`tel:${phoneDigits(settings.phone)}`}>{settings.phone}</a>
            </li>
            {settings.whatsapp ? (
              <li>
                <Icon name="chat" size={17} />
                <a href={whatsappLink(settings.whatsapp)} target="_blank" rel="noopener noreferrer">
                  WhatsApp us
                </a>
              </li>
            ) : null}
            <li>
              <Icon name="mail" size={17} />
              <a href={`mailto:${settings.email}`}>{settings.email}</a>
            </li>
            {settings.office_hours ? (
              <li>
                <Icon name="clock" size={17} />
                <span>{settings.office_hours}</span>
              </li>
            ) : null}
            {settings.address ? (
              <li>
                <Icon name="pin" size={17} />
                <span>{settings.address}</span>
              </li>
            ) : null}
          </ul>
        </div>
      </div>
      <div className="site-footer__base">
        <p>
          © {year} {settings.company_name}
        </p>
        <Link href="/admin" className="site-footer__team" rel="nofollow">
          Team sign-in
        </Link>
      </div>
    </footer>
  );
}
