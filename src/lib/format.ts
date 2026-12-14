import { PHOTO_WIDTHS, type Photo } from './types';

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

export const formatPrice = (rupees: number) => inr.format(rupees);

export function slugify(text: string): string {
  return (
    text
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/&/g, ' and ')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60)
      .replace(/-+$/g, '') || 'tour'
  );
}

export const tourSlug = (id: number, title: string) => `${slugify(title)}-${id}`;
export const tourPath = (slug: string) => `/tours/${slug}`;

/** Reads the id from the end of a tour slug, e.g. "spiti-valley-road-journey-2" -> 2. */
export function idFromSlug(slug: string): number | null {
  const match = /(?:^|-)(\d+)$/.exec(slug);
  if (!match) return null;
  const id = Number(match[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

const widthsFor = (photo: Photo) => PHOTO_WIDTHS.map((target) => ({ target, actual: Math.min(target, photo.width) }));

const photoPrefix = (photo: Photo) => photo.base || `/media/${photo.id}`;

export function photoUrl(photo: Photo, width: (typeof PHOTO_WIDTHS)[number] = 960) {
  return `${photoPrefix(photo)}-${width}.webp`;
}

export function photoSrcSet(photo: Photo) {
  const seen = new Set<number>();
  return widthsFor(photo)
    .filter(({ actual }) => (seen.has(actual) ? false : (seen.add(actual), true)))
    .map(({ target, actual }) => `${photoPrefix(photo)}-${target}.webp ${actual}w`)
    .join(', ');
}

export const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

export const durationLabel = (days: number) => (days === 1 ? '1 day' : `${days} days · ${days - 1} night${days - 1 === 1 ? '' : 's'}`);

/** Digits only, for tel: and wa.me links. */
export function phoneDigits(phone: string) {
  return phone.replace(/[^\d+]/g, '');
}

export function whatsappLink(phone: string, text?: string) {
  let digits = phone.replace(/\D/g, '');
  if (digits.length === 10) digits = `91${digits}`;
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}
