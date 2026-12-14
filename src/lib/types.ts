/** Shapes shared by the server, the public pages and the control panel. */

/** `base` is the cloud address prefix of the photo's files, or '' when they are served from /media. */
export type Photo = { id: string; width: number; height: number; alt: string; base: string };

export type Tour = {
  id: number;
  slug: string;
  title: string;
  destination: string;
  durationDays: number;
  price: number;
  summary: string;
  description: string;
  isPublished: boolean;
  isFeatured: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  photos: Photo[];
  /** Every departure date, oldest first. */
  dates: string[];
};

export type OfferStatus = 'active' | 'upcoming' | 'expired';

export type Offer = {
  id: number;
  title: string;
  highlight: string;
  details: string;
  terms: string;
  validFrom: string;
  validUntil: string;
  tourId: number | null;
  tourTitle: string | null;
  tourSlug: string | null;
  tourPhoto: Photo | null;
  isPublished: boolean;
  status: OfferStatus;
  updatedAt: string;
  deletedAt: string | null;
};

export type Enquiry = {
  id: number;
  name: string;
  phone: string;
  email: string;
  tourId: number | null;
  tourTitle: string;
  travelMonth: string;
  travellers: number | null;
  message: string;
  status: 'new' | 'done';
  createdAt: string;
};

export const PHOTO_WIDTHS = [480, 960, 1600] as const;
export const MAX_PHOTOS_PER_TOUR = 20;
export const MAX_UPLOAD_MB = 20;
