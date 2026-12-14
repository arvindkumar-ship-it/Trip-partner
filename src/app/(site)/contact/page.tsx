import type { Metadata } from 'next';
import { Icon } from '@/components/Icon';
import { EnquiryForm } from '@/components/site/EnquiryForm';
import { publicTours, siteSettings } from '@/lib/content';
import { phoneDigits, whatsappLink } from '@/lib/format';

export const metadata: Metadata = { title: 'Plan a trip', description: 'Send us an enquiry, call or WhatsApp. We reply to every message.' };

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ tour?: string }> }) {
  const settings = await siteSettings();
  const tours = (await publicTours()).map((tour) => ({ id: tour.id, title: tour.title }));
  const requested = Number((await searchParams).tour);
  const defaultTourId = tours.some((tour) => tour.id === requested) ? requested : undefined;

  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-head__title">Plan a trip with us</h1>
        <p className="page-head__lead">Tell us a little about your trip. We will call you back to suggest dates, rooms and the final price. There is nothing to pay at this stage.</p>
      </header>
      <div className="contact-layout">
        <section className="panel" aria-label="Enquiry form">
          <EnquiryForm tours={tours} defaultTourId={defaultTourId} />
        </section>
        <aside className="contact-details" aria-labelledby="direct-heading">
          <h2 id="direct-heading" className="contact-details__title">
            Or reach us directly
          </h2>
          <ul className="contact-details__list">
            <li>
              <span className="contact-details__icon">
                <Icon name="phone" size={20} />
              </span>
              <span>
                <span className="contact-details__label">Phone</span>
                <a href={`tel:${phoneDigits(settings.phone)}`}>{settings.phone}</a>
              </span>
            </li>
            {settings.whatsapp ? (
              <li>
                <span className="contact-details__icon">
                  <Icon name="chat" size={20} />
                </span>
                <span>
                  <span className="contact-details__label">WhatsApp</span>
                  <a href={whatsappLink(settings.whatsapp, `Hello ${settings.company_name}, I would like to plan a trip.`)} target="_blank" rel="noopener noreferrer">
                    {settings.whatsapp}
                  </a>
                </span>
              </li>
            ) : null}
            <li>
              <span className="contact-details__icon">
                <Icon name="mail" size={20} />
              </span>
              <span>
                <span className="contact-details__label">Email</span>
                <a href={`mailto:${settings.email}`}>{settings.email}</a>
              </span>
            </li>
            {settings.office_hours ? (
              <li>
                <span className="contact-details__icon">
                  <Icon name="clock" size={20} />
                </span>
                <span>
                  <span className="contact-details__label">Office hours</span>
                  {settings.office_hours}
                </span>
              </li>
            ) : null}
            {settings.address ? (
              <li>
                <span className="contact-details__icon">
                  <Icon name="pin" size={20} />
                </span>
                <span>
                  <span className="contact-details__label">Office</span>
                  {settings.address}
                </span>
              </li>
            ) : null}
          </ul>
        </aside>
      </div>
    </div>
  );
}
