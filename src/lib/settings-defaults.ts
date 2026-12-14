export const SETTING_KEYS = ['company_name', 'tagline', 'intro', 'phone', 'whatsapp', 'email', 'address', 'office_hours'] as const;
export type SettingKey = (typeof SETTING_KEYS)[number];
export type SiteSettings = Record<SettingKey, string>;

export const DEFAULT_SETTINGS: SiteSettings = {
  company_name: 'Northfold Journeys',
  tagline: 'Small-group tours across India, planned by people who have walked every route.',
  intro:
    'We are a small team of travellers. Every tour on this site is one we have taken ourselves, more than once, before we ever offered it to you. We keep groups small, stay in places run by local families where we can, and plan each day so there is time to actually see where you are.',
  phone: '+91 98765 43210',
  whatsapp: '+91 98765 43210',
  email: 'hello@example.com',
  address: 'Office address, City, State 000000',
  office_hours: 'Mon – Sat, 10 am – 7 pm',
};

export const SETTING_LIMITS: Record<SettingKey, { label: string; max: number; required: boolean; hint?: string }> = {
  company_name: { label: 'Company name', max: 60, required: true },
  tagline: { label: 'Tagline', max: 160, required: true, hint: 'One line under the company name on the home page.' },
  intro: { label: 'About the company', max: 900, required: true, hint: 'A short paragraph shown on the home page.' },
  phone: { label: 'Phone number', max: 30, required: true },
  whatsapp: { label: 'WhatsApp number', max: 30, required: false, hint: 'Leave empty to hide the WhatsApp button.' },
  email: { label: 'Email address', max: 120, required: true },
  address: { label: 'Office address', max: 200, required: false },
  office_hours: { label: 'Office hours', max: 80, required: false },
};
