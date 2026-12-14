/**
 * Countries offered in the phone field, with the number of digits a phone
 * number has there after the country code. India comes first; the rest are
 * where most Indian travellers and NRI families call from.
 */
export type Country = { iso: string; name: string; dial: string; min: number; max: number; example: string };

export const COUNTRIES: Country[] = [
  { iso: 'IN', name: 'India', dial: '91', min: 10, max: 10, example: '98765 43210' },
  { iso: 'AE', name: 'United Arab Emirates', dial: '971', min: 9, max: 9, example: '50 123 4567' },
  { iso: 'US', name: 'United States', dial: '1', min: 10, max: 10, example: '201 555 0123' },
  { iso: 'CA', name: 'Canada', dial: '1', min: 10, max: 10, example: '416 555 0123' },
  { iso: 'GB', name: 'United Kingdom', dial: '44', min: 10, max: 10, example: '7400 123456' },
  { iso: 'AU', name: 'Australia', dial: '61', min: 9, max: 9, example: '412 345 678' },
  { iso: 'SG', name: 'Singapore', dial: '65', min: 8, max: 8, example: '8123 4567' },
  { iso: 'SA', name: 'Saudi Arabia', dial: '966', min: 9, max: 9, example: '51 234 5678' },
  { iso: 'QA', name: 'Qatar', dial: '974', min: 8, max: 8, example: '3312 3456' },
  { iso: 'OM', name: 'Oman', dial: '968', min: 8, max: 8, example: '9212 3456' },
  { iso: 'KW', name: 'Kuwait', dial: '965', min: 8, max: 8, example: '500 12345' },
  { iso: 'BH', name: 'Bahrain', dial: '973', min: 8, max: 8, example: '3600 1234' },
  { iso: 'NP', name: 'Nepal', dial: '977', min: 10, max: 10, example: '984 1234567' },
  { iso: 'BD', name: 'Bangladesh', dial: '880', min: 10, max: 10, example: '1812 345678' },
  { iso: 'LK', name: 'Sri Lanka', dial: '94', min: 9, max: 9, example: '71 234 5678' },
  { iso: 'MY', name: 'Malaysia', dial: '60', min: 9, max: 10, example: '12 345 6789' },
  { iso: 'DE', name: 'Germany', dial: '49', min: 10, max: 11, example: '1512 3456789' },
  { iso: 'FR', name: 'France', dial: '33', min: 9, max: 9, example: '6 12 34 56 78' },
  { iso: 'NZ', name: 'New Zealand', dial: '64', min: 8, max: 10, example: '21 123 4567' },
];

export const DEFAULT_COUNTRY = COUNTRIES[0]!;

export const countryByIso = (iso: string) => COUNTRIES.find((country) => country.iso === iso);

/** A message if the national number does not fit the country, otherwise null. */
export function phoneProblem(country: Country, national: string): string | null {
  const digits = national.replace(/\D/g, '');
  if (!digits) return 'Please add a phone number so we can call you back.';
  if (country.iso === 'IN' && digits.length === 10 && !/^[6-9]/.test(digits)) return 'Indian mobile numbers start with 6, 7, 8 or 9. Please check the number.';
  if (digits.length < country.min || digits.length > country.max) {
    const need = country.min === country.max ? `exactly ${country.min}` : `${country.min} to ${country.max}`;
    return `Phone numbers in ${country.name} have ${need} digits after +${country.dial}. You entered ${digits.length}.`;
  }
  return null;
}

/** "+91 98765 43210" style, the way the team sees it in Enquiries. */
export function formatPhone(country: Country, national: string): string {
  const digits = national.replace(/\D/g, '');
  const grouped = country.iso === 'IN' && digits.length === 10 ? `${digits.slice(0, 5)} ${digits.slice(5)}` : digits;
  return `+${country.dial} ${grouped}`;
}
