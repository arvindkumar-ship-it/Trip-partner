import 'server-only';
import { ApiError, invalid, notFound } from './api';
import { countryByIso, DEFAULT_COUNTRY, formatPhone, phoneProblem } from './countries';
import { db } from './db';
import { isIsoDate, todayIso } from './dates';
import { tourSlug } from './format';
import { deletePhotoFiles } from './images';
import { DEFAULT_SETTINGS, SETTING_KEYS, SETTING_LIMITS, type SiteSettings } from './settings-defaults';
import { MAX_PHOTOS_PER_TOUR, type Enquiry, type Offer, type OfferStatus, type Photo, type Tour } from './types';

const TRASH_DAYS = 30;

/* ===========================================================================
 * Tours
 * ========================================================================= */

type TourRow = {
  id: number;
  title: string;
  destination: string;
  duration_days: number;
  price: number;
  summary: string;
  description: string;
  is_published: number;
  is_featured: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

async function photosFor(ids: number[]): Promise<Map<number, Photo[]>> {
  const map = new Map<number, Photo[]>();
  if (ids.length === 0) return map;
  const rows = await db()
    .prepare(`SELECT id, tour_id, width, height, alt, base FROM photos WHERE tour_id IN (${ids.map(() => '?').join(',')}) ORDER BY position, created_at`)
    .all<Photo & { tour_id: number }>(...ids);
  for (const { tour_id, ...photo } of rows) {
    const list = map.get(tour_id) ?? [];
    list.push(photo);
    map.set(tour_id, list);
  }
  return map;
}

async function datesFor(ids: number[]): Promise<Map<number, string[]>> {
  const map = new Map<number, string[]>();
  if (ids.length === 0) return map;
  const rows = await db()
    .prepare(`SELECT tour_id, start_date FROM tour_dates WHERE tour_id IN (${ids.map(() => '?').join(',')}) ORDER BY start_date`)
    .all<{ tour_id: number; start_date: string }>(...ids);
  for (const row of rows) {
    const list = map.get(row.tour_id) ?? [];
    list.push(row.start_date);
    map.set(row.tour_id, list);
  }
  return map;
}

async function hydrate(rows: TourRow[]): Promise<Tour[]> {
  const ids = rows.map((row) => row.id);
  const [photos, dates] = await Promise.all([photosFor(ids), datesFor(ids)]);
  return rows.map((row) => ({
    id: row.id,
    slug: tourSlug(row.id, row.title),
    title: row.title,
    destination: row.destination,
    durationDays: row.duration_days,
    price: row.price,
    summary: row.summary,
    description: row.description,
    isPublished: row.is_published === 1,
    isFeatured: row.is_featured === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    photos: photos.get(row.id) ?? [],
    dates: dates.get(row.id) ?? [],
  }));
}

/** Tours visitors can see. Featured first, then those leaving soonest. */
export async function publicTours(options: { featuredOnly?: boolean } = {}): Promise<Tour[]> {
  const rows = await db()
    .prepare(
      `SELECT t.* FROM tours t
       WHERE t.deleted_at IS NULL AND t.is_published = 1 ${options.featuredOnly ? 'AND t.is_featured = 1' : ''}
       ORDER BY t.is_featured DESC,
         COALESCE((SELECT MIN(start_date) FROM tour_dates d WHERE d.tour_id = t.id AND d.start_date >= ?), '9999') ASC,
         t.updated_at DESC`,
    )
    .all<TourRow>(todayIso());
  return hydrate(rows);
}

export async function publicTour(id: number): Promise<Tour | null> {
  const row = await db().prepare('SELECT * FROM tours WHERE id = ? AND deleted_at IS NULL AND is_published = 1').get<TourRow>(id);
  return row ? (await hydrate([row]))[0]! : null;
}

export async function adminTours(): Promise<{ tours: Tour[]; deleted: Tour[] }> {
  await purgeOldTrash();
  const rows = await db().prepare('SELECT * FROM tours ORDER BY updated_at DESC').all<TourRow>();
  const all = await hydrate(rows);
  return { tours: all.filter((tour) => !tour.deletedAt), deleted: all.filter((tour) => tour.deletedAt) };
}

export async function adminTour(id: number): Promise<Tour | null> {
  if (!Number.isSafeInteger(id)) return null;
  const row = await db().prepare('SELECT * FROM tours WHERE id = ? AND deleted_at IS NULL').get<TourRow>(id);
  return row ? (await hydrate([row]))[0]! : null;
}

export async function tourOptions(): Promise<{ id: number; title: string }[]> {
  return db().prepare('SELECT id, title FROM tours WHERE deleted_at IS NULL ORDER BY title COLLATE NOCASE').all<{ id: number; title: string }>();
}

/* ---- Saving a tour ------------------------------------------------------ */

type TourInput = {
  title: string;
  destination: string;
  durationDays: number;
  price: number;
  summary: string;
  description: string;
  isPublished: boolean;
  isFeatured: boolean;
  dates: string[];
  photos: { id: string; alt: string }[];
};

const text = (value: unknown) => (typeof value === 'string' ? value.replace(/\r\n/g, '\n').trim() : '');
const oneLine = (value: unknown) => text(value).replace(/\s+/g, ' ');

function checkLength(fields: Record<string, string>, key: string, value: string, label: string, min: number, max: number) {
  if (value.length === 0 && min > 0) fields[key] = `Please add ${label}.`;
  else if (value.length < min) fields[key] = `${capital(label)} is too short. Please write at least ${min} characters.`;
  else if (value.length > max) fields[key] = `${capital(label)} is too long. Please keep it under ${max} characters (now ${value.length}).`;
}

const capital = (value: string) => value.replace(/^(a |an |the )/i, '').replace(/^\w/, (c) => c.toUpperCase());

function wholeNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.round(value) === value ? value : null;
  if (typeof value === 'string' && /^\s*[\d,]+\s*$/.test(value)) return Number(value.replace(/[,\s]/g, ''));
  return null;
}

function parseTour(body: Record<string, unknown>): TourInput {
  const fields: Record<string, string> = {};
  const title = oneLine(body.title);
  const destination = oneLine(body.destination);
  const summary = oneLine(body.summary);
  const description = text(body.description).replace(/\n{3,}/g, '\n\n');
  checkLength(fields, 'title', title, 'a tour name', 3, 90);
  checkLength(fields, 'destination', destination, 'the places covered', 2, 90);
  checkLength(fields, 'summary', summary, 'a short summary', 10, 220);
  checkLength(fields, 'description', description, 'a full description', 20, 6000);

  const durationDays = wholeNumber(body.durationDays);
  if (durationDays === null || durationDays < 1) fields.durationDays = 'Please enter how many days the tour lasts, as a whole number.';
  else if (durationDays > 60) fields.durationDays = 'A tour can be up to 60 days long.';

  const price = wholeNumber(body.price);
  if (price === null || price < 1) fields.price = 'Please enter the price per person in rupees, numbers only.';
  else if (price > 9_999_999) fields.price = 'That price looks too high. Please check the number.';

  const rawDates = Array.isArray(body.dates) ? body.dates : [];
  const dates = [...new Set(rawDates.filter(isIsoDate))].sort();
  if (rawDates.length !== rawDates.filter(isIsoDate).length) fields.dates = 'One of the dates could not be read. Please remove it and add it again.';
  if (dates.length > 60) fields.dates = 'A tour can have up to 60 departure dates.';

  const rawPhotos = Array.isArray(body.photos) ? body.photos : [];
  const photos = rawPhotos
    .filter((photo): photo is { id: string; alt?: unknown } => !!photo && typeof photo === 'object' && typeof (photo as { id?: unknown }).id === 'string')
    .map((photo) => ({ id: photo.id, alt: oneLine(photo.alt).slice(0, 160) }));
  if (photos.length > MAX_PHOTOS_PER_TOUR) fields.photos = `A tour can have up to ${MAX_PHOTOS_PER_TOUR} photos. Please remove ${photos.length - MAX_PHOTOS_PER_TOUR}.`;

  if (Object.keys(fields).length) throw invalid(fields);
  return {
    title,
    destination,
    summary,
    description,
    durationDays: durationDays!,
    price: price!,
    isPublished: body.isPublished !== false,
    isFeatured: body.isFeatured === true,
    dates,
    photos,
  };
}

export async function saveTour(id: number | null, body: Record<string, unknown>): Promise<Tour> {
  const input = parseTour(body);
  const removed: { id: string; base: string }[] = [];

  const savedId = await db().transaction(async (tx) => {
    let tourId = id;
    if (tourId === null) {
      const result = await tx
        .prepare(
          `INSERT INTO tours (title, destination, duration_days, price, summary, description, is_published, is_featured)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(input.title, input.destination, input.durationDays, input.price, input.summary, input.description, input.isPublished, input.isFeatured);
      tourId = result.lastInsertRowid;
    } else {
      const result = await tx
        .prepare(
          `UPDATE tours SET title = ?, destination = ?, duration_days = ?, price = ?, summary = ?, description = ?,
             is_published = ?, is_featured = ?, updated_at = datetime('now')
           WHERE id = ? AND deleted_at IS NULL`,
        )
        .run(input.title, input.destination, input.durationDays, input.price, input.summary, input.description, input.isPublished, input.isFeatured, tourId);
      if (result.changes === 0) throw notFound('tour');
    }

    // Photos: every id must be a fresh upload or already belong to this tour.
    const knownRows = input.photos.length
      ? await tx
          .prepare(`SELECT id, tour_id FROM photos WHERE id IN (${input.photos.map(() => '?').join(',')})`)
          .all<{ id: string; tour_id: number | null }>(...input.photos.map((photo) => photo.id))
      : [];
    const known = new Map(knownRows.map((row) => [row.id, row.tour_id]));
    for (const photo of input.photos) {
      if (!known.has(photo.id)) throw new ApiError(422, 'One of the photos did not finish uploading. Please remove it and upload it again.', { photos: 'A photo is missing. Remove it and upload it again.' });
      const owner = known.get(photo.id);
      if (owner !== null && owner !== tourId) throw new ApiError(422, 'One of the photos belongs to another tour. Please upload it again.', { photos: 'A photo belongs to another tour.' });
    }
    const keep = new Set(input.photos.map((photo) => photo.id));
    for (const row of await tx.prepare('SELECT id, base FROM photos WHERE tour_id = ?').all<{ id: string; base: string }>(tourId)) {
      if (!keep.has(row.id)) removed.push(row);
    }
    if (removed.length) await tx.prepare(`DELETE FROM photos WHERE id IN (${removed.map(() => '?').join(',')})`).run(...removed.map((photo) => photo.id));
    for (const [index, photo] of input.photos.entries()) {
      await tx.prepare('UPDATE photos SET tour_id = ?, position = ?, alt = ? WHERE id = ?').run(tourId, index, photo.alt, photo.id);
    }

    await tx.prepare('DELETE FROM tour_dates WHERE tour_id = ?').run(tourId);
    for (const date of input.dates) await tx.prepare('INSERT INTO tour_dates (tour_id, start_date) VALUES (?, ?)').run(tourId, date);
    return tourId;
  });

  await deletePhotoFiles(removed);
  return (await adminTour(savedId))!;
}

export async function setTourDeleted(id: number, deleted: boolean) {
  const result = await db()
    .prepare(`UPDATE tours SET deleted_at = ${deleted ? "datetime('now')" : 'NULL'}, updated_at = datetime('now') WHERE id = ? AND deleted_at IS ${deleted ? 'NULL' : 'NOT NULL'}`)
    .run(id);
  if (result.changes === 0) throw notFound('tour');
}

export async function setTourFlags(id: number, flags: { isPublished?: boolean; isFeatured?: boolean }) {
  const sets: string[] = [];
  const values: number[] = [];
  if (typeof flags.isPublished === 'boolean') (sets.push('is_published = ?'), values.push(+flags.isPublished));
  if (typeof flags.isFeatured === 'boolean') (sets.push('is_featured = ?'), values.push(+flags.isFeatured));
  if (!sets.length) throw new ApiError(400, 'Nothing to change.');
  const result = await db()
    .prepare(`UPDATE tours SET ${sets.join(', ')}, updated_at = datetime('now') WHERE id = ? AND deleted_at IS NULL`)
    .run(...values, id);
  if (result.changes === 0) throw notFound('tour');
}

/** Tours and offers stay restorable for 30 days after deletion, then go for good. */
async function purgeOldTrash() {
  const cutoff = `-${TRASH_DAYS} days`;
  const old = await db().prepare("SELECT id FROM tours WHERE deleted_at IS NOT NULL AND deleted_at < datetime('now', ?)").all<{ id: number }>(cutoff);
  if (old.length) {
    const ids = old.map((row) => row.id);
    const marks = ids.map(() => '?').join(',');
    const photos = await db().prepare(`SELECT id, base FROM photos WHERE tour_id IN (${marks})`).all<{ id: string; base: string }>(...ids);
    await db().transaction(async (tx) => {
      // Done by hand rather than relying on foreign keys, which a remote database may not enforce.
      await tx.prepare(`DELETE FROM photos WHERE tour_id IN (${marks})`).run(...ids);
      await tx.prepare(`DELETE FROM tour_dates WHERE tour_id IN (${marks})`).run(...ids);
      await tx.prepare(`UPDATE offers SET tour_id = NULL WHERE tour_id IN (${marks})`).run(...ids);
      await tx.prepare(`UPDATE enquiries SET tour_id = NULL WHERE tour_id IN (${marks})`).run(...ids);
      await tx.prepare(`DELETE FROM tours WHERE id IN (${marks})`).run(...ids);
    });
    await deletePhotoFiles(photos);
  }
  await db().prepare("DELETE FROM offers WHERE deleted_at IS NOT NULL AND deleted_at < datetime('now', ?)").run(cutoff);
  await db().prepare("DELETE FROM enquiries WHERE deleted_at IS NOT NULL AND deleted_at < datetime('now', ?)").run(cutoff);
}

/* ===========================================================================
 * Offers
 * ========================================================================= */

type OfferRow = {
  id: number;
  title: string;
  highlight: string;
  details: string;
  terms: string;
  valid_from: string;
  valid_until: string;
  tour_id: number | null;
  tour_title: string | null;
  tour_deleted: string | null;
  tour_published: number | null;
  is_published: number;
  updated_at: string;
  deleted_at: string | null;
};

export function offerStatus(validFrom: string, validUntil: string, today = todayIso()): OfferStatus {
  if (validUntil < today) return 'expired';
  if (validFrom > today) return 'upcoming';
  return 'active';
}

async function hydrateOffers(rows: OfferRow[], forPublic: boolean): Promise<Offer[]> {
  const today = todayIso();
  const tourIds = [...new Set(rows.map((row) => row.tour_id).filter((id): id is number => id !== null))];
  const covers = await photosFor(tourIds);
  return rows.map((row) => {
    // A linked tour that is deleted (or hidden, on the public site) is treated as no link.
    const tourVisible = row.tour_id !== null && row.tour_deleted === null && (!forPublic || row.tour_published === 1);
    return {
      id: row.id,
      title: row.title,
      highlight: row.highlight,
      details: row.details,
      terms: row.terms,
      validFrom: row.valid_from,
      validUntil: row.valid_until,
      tourId: tourVisible ? row.tour_id : null,
      tourTitle: tourVisible ? row.tour_title : null,
      tourSlug: tourVisible ? tourSlug(row.tour_id!, row.tour_title!) : null,
      tourPhoto: tourVisible ? (covers.get(row.tour_id!)?.[0] ?? null) : null,
      isPublished: row.is_published === 1,
      status: offerStatus(row.valid_from, row.valid_until, today),
      updatedAt: row.updated_at,
      deletedAt: row.deleted_at,
    };
  });
}

const OFFER_SELECT = `SELECT o.*, t.title AS tour_title, t.deleted_at AS tour_deleted, t.is_published AS tour_published
  FROM offers o LEFT JOIN tours t ON t.id = o.tour_id`;

export async function publicOffers(): Promise<Offer[]> {
  const today = todayIso();
  const rows = await db()
    .prepare(`${OFFER_SELECT} WHERE o.deleted_at IS NULL AND o.is_published = 1 AND o.valid_from <= ? AND o.valid_until >= ? ORDER BY o.valid_until ASC, o.id DESC`)
    .all<OfferRow>(today, today);
  return hydrateOffers(rows, true);
}

export async function adminOffers(): Promise<{ offers: Offer[]; deleted: Offer[] }> {
  await purgeOldTrash();
  const rows = await db().prepare(`${OFFER_SELECT} ORDER BY o.valid_until DESC, o.id DESC`).all<OfferRow>();
  const all = await hydrateOffers(rows, false);
  return { offers: all.filter((offer) => !offer.deletedAt), deleted: all.filter((offer) => offer.deletedAt) };
}

export async function adminOffer(id: number): Promise<Offer | null> {
  if (!Number.isSafeInteger(id)) return null;
  const row = await db().prepare(`${OFFER_SELECT} WHERE o.id = ? AND o.deleted_at IS NULL`).get<OfferRow>(id);
  return row ? (await hydrateOffers([row], false))[0]! : null;
}

export async function saveOffer(id: number | null, body: Record<string, unknown>): Promise<Offer> {
  const fields: Record<string, string> = {};
  const title = oneLine(body.title);
  const highlight = oneLine(body.highlight);
  const details = text(body.details).replace(/\n{3,}/g, '\n\n');
  const terms = text(body.terms).replace(/\n{3,}/g, '\n\n');
  checkLength(fields, 'title', title, 'an offer name', 3, 90);
  checkLength(fields, 'highlight', highlight, 'the discount', 2, 24);
  checkLength(fields, 'details', details, 'the offer details', 10, 1000);
  checkLength(fields, 'terms', terms, 'the terms', 0, 600);

  const validFrom = body.validFrom;
  const validUntil = body.validUntil;
  if (!isIsoDate(validFrom)) fields.validFrom = 'Please choose the date the offer starts.';
  if (!isIsoDate(validUntil)) fields.validUntil = 'Please choose the last day of the offer.';
  else if (isIsoDate(validFrom) && validUntil < validFrom) fields.validUntil = 'The last day must be on or after the start date.';

  let tourId: number | null = null;
  if (body.tourId !== null && body.tourId !== undefined && body.tourId !== '') {
    tourId = Number(body.tourId);
    const exists = Number.isInteger(tourId) && (await db().prepare('SELECT 1 FROM tours WHERE id = ? AND deleted_at IS NULL').get(tourId));
    if (!exists) fields.tourId = 'That tour no longer exists. Please choose another, or "All tours".';
  }
  if (Object.keys(fields).length) throw invalid(fields);

  const isPublished = body.isPublished !== false;
  const conn = db();
  let savedId = id;
  if (savedId === null) {
    savedId = (
      await conn
        .prepare('INSERT INTO offers (title, highlight, details, terms, valid_from, valid_until, tour_id, is_published) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .run(title, highlight, details, terms, validFrom as string, validUntil as string, tourId, isPublished)
    ).lastInsertRowid;
  } else {
    const result = await conn
      .prepare(
        `UPDATE offers SET title = ?, highlight = ?, details = ?, terms = ?, valid_from = ?, valid_until = ?, tour_id = ?, is_published = ?,
           updated_at = datetime('now') WHERE id = ? AND deleted_at IS NULL`,
      )
      .run(title, highlight, details, terms, validFrom as string, validUntil as string, tourId, isPublished, savedId);
    if (result.changes === 0) throw notFound('offer');
  }
  return (await adminOffer(savedId))!;
}

export async function setOffersDeleted(ids: number[], deleted: boolean): Promise<number> {
  if (!ids.length) return 0;
  const result = await db()
    .prepare(
      `UPDATE offers SET deleted_at = ${deleted ? "datetime('now')" : 'NULL'}, updated_at = datetime('now')
       WHERE id IN (${ids.map(() => '?').join(',')}) AND deleted_at IS ${deleted ? 'NULL' : 'NOT NULL'}`,
    )
    .run(...ids);
  return result.changes;
}

export async function expiredOfferIds(): Promise<number[]> {
  return (await db().prepare('SELECT id FROM offers WHERE deleted_at IS NULL AND valid_until < ?').all<{ id: number }>(todayIso())).map((row) => row.id);
}

/* ===========================================================================
 * Enquiries
 * ========================================================================= */

type EnquiryRow = {
  id: number;
  name: string;
  phone: string;
  email: string;
  tour_id: number | null;
  tour_title: string;
  travel_month: string;
  travellers: number | null;
  message: string;
  status: 'new' | 'done';
  created_at: string;
};

const toEnquiry = (row: EnquiryRow): Enquiry => ({
  id: row.id,
  name: row.name,
  phone: row.phone,
  email: row.email,
  tourId: row.tour_id,
  tourTitle: row.tour_title,
  travelMonth: row.travel_month,
  travellers: row.travellers,
  message: row.message,
  status: row.status,
  createdAt: row.created_at,
});

export async function adminEnquiries(): Promise<Enquiry[]> {
  return (await db().prepare('SELECT * FROM enquiries WHERE deleted_at IS NULL ORDER BY created_at DESC, id DESC').all<EnquiryRow>()).map(toEnquiry);
}

export async function newEnquiryCount(): Promise<number> {
  return (await db().prepare("SELECT COUNT(*) AS n FROM enquiries WHERE deleted_at IS NULL AND status = 'new'").get<{ n: number }>())?.n ?? 0;
}

export async function createEnquiry(body: Record<string, unknown>): Promise<void> {
  const fields: Record<string, string> = {};
  const name = oneLine(body.name);
  const phone = oneLine(body.phone);
  const email = oneLine(body.email).toLowerCase();
  const message = text(body.message);
  const travelMonth = oneLine(body.travelMonth).slice(0, 30);
  checkLength(fields, 'name', name, 'your name', 2, 80);
  // The form sends "+<code> <number>" and the country it picked; the number must fit that country.
  const country = countryByIso(typeof body.phoneCountry === 'string' ? body.phoneCountry : '') ?? DEFAULT_COUNTRY;
  let national = phone.replace(/\D/g, '');
  if (phone.trim().startsWith('+') && national.startsWith(country.dial)) national = national.slice(country.dial.length);
  const phoneError = /[^\d\s+()-]/.test(phone) ? 'Please use digits only for the phone number.' : phoneProblem(country, national);
  if (phoneError) fields.phone = phoneError;
  const storedPhone = formatPhone(country, national);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) fields.email = 'Please check the email address, or leave it empty.';
  if (email.length > 120) fields.email = 'That email address is too long.';
  checkLength(fields, 'message', message, 'your message', 0, 2000);

  let travellers: number | null = null;
  if (body.travellers !== undefined && body.travellers !== null && body.travellers !== '') {
    travellers = wholeNumber(body.travellers);
    if (travellers === null || travellers < 1 || travellers > 99) fields.travellers = 'Please enter the number of travellers, from 1 to 99.';
  }

  let tourId: number | null = null;
  let tourTitle = '';
  if (body.tourId !== undefined && body.tourId !== null && body.tourId !== '') {
    const tourNumber = Number(body.tourId);
    const tour = Number.isSafeInteger(tourNumber)
      ? await db().prepare('SELECT id, title FROM tours WHERE id = ? AND deleted_at IS NULL AND is_published = 1').get<{ id: number; title: string }>(tourNumber)
      : undefined;
    if (tour) ({ id: tourId, title: tourTitle } = tour);
  }
  if (Object.keys(fields).length) throw invalid(fields);

  await db()
    .prepare('INSERT INTO enquiries (name, phone, email, tour_id, tour_title, travel_month, travellers, message) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(name, storedPhone, email, tourId, tourTitle, travelMonth, travellers, message);
}

export async function setEnquiryStatus(id: number, status: 'new' | 'done') {
  const result = await db().prepare('UPDATE enquiries SET status = ? WHERE id = ? AND deleted_at IS NULL').run(status, id);
  if (result.changes === 0) throw notFound('enquiry');
}

export async function setEnquiryDeleted(id: number, deleted: boolean) {
  const result = await db()
    .prepare(`UPDATE enquiries SET deleted_at = ${deleted ? "datetime('now')" : 'NULL'} WHERE id = ? AND deleted_at IS ${deleted ? 'NULL' : 'NOT NULL'}`)
    .run(id);
  if (result.changes === 0) throw notFound('enquiry');
}

/* ===========================================================================
 * Site settings
 * ========================================================================= */

export async function siteSettings(): Promise<SiteSettings> {
  const rows = await db().prepare('SELECT key, value FROM settings').all<{ key: string; value: string }>();
  const settings: SiteSettings = { ...DEFAULT_SETTINGS };
  for (const row of rows) if ((SETTING_KEYS as readonly string[]).includes(row.key)) settings[row.key as keyof SiteSettings] = row.value;
  return settings;
}

export async function saveSettings(body: Record<string, unknown>): Promise<SiteSettings> {
  const fields: Record<string, string> = {};
  const next = {} as SiteSettings;
  for (const key of SETTING_KEYS) {
    const limit = SETTING_LIMITS[key];
    const value = key === 'intro' ? text(body[key]) : oneLine(body[key]);
    if (limit.required && !value) fields[key] = `Please add the ${limit.label.toLowerCase()}.`;
    else if (value.length > limit.max) fields[key] = `Please keep this under ${limit.max} characters (now ${value.length}).`;
    next[key] = value;
  }
  if (next.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(next.email)) fields.email = 'Please check the email address.';
  for (const key of ['phone', 'whatsapp'] as const) {
    const digits = next[key].replace(/\D/g, '');
    if (next[key] && (digits.length < 10 || digits.length > 15)) fields[key] = 'Please check the number. It should have 10 digits, plus the country code.';
  }
  if (Object.keys(fields).length) throw invalid(fields);
  await db().transaction(async (tx) => {
    for (const key of SETTING_KEYS) {
      await tx.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, next[key]);
    }
  });
  return siteSettings();
}
