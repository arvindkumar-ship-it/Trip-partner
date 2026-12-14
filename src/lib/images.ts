import 'server-only';
import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { ApiError } from './api';
import { db } from './db';
import { removeFiles, saveFile, STORAGE_MISSING } from './storage';
import { MAX_UPLOAD_MB, PHOTO_WIDTHS, type Photo } from './types';

sharp.cache(false);
sharp.concurrency(1);

/**
 * Stores an uploaded photo as three WebP sizes (480, 960, 1600 px wide). The
 * photo is not attached to any tour until the tour is saved, so a half-filled
 * form never leaks photos onto the website.
 */
export async function storeUpload(file: File): Promise<Photo> {
  if (file.size === 0) throw new ApiError(422, 'This file is empty. Please choose the photo again.');
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) throw new ApiError(413, `This photo is larger than ${MAX_UPLOAD_MB} MB. Please choose a smaller one.`);

  const input = Buffer.from(await file.arrayBuffer());
  let image: ReturnType<typeof sharp>;
  let meta: Awaited<ReturnType<ReturnType<typeof sharp>['metadata']>>;
  try {
    image = sharp(input, { failOn: 'error', limitInputPixels: 80_000_000 }).rotate();
    meta = await image.metadata();
  } catch {
    throw unreadable(file);
  }
  if (!meta.width || !meta.height || !['jpeg', 'png', 'webp', 'gif', 'avif', 'tiff'].includes(meta.format ?? '')) throw unreadable(file);

  // EXIF orientation 5–8 means the stored pixels are rotated a quarter turn.
  const turned = (meta.orientation ?? 1) >= 5;
  const width = turned ? meta.height : meta.width;
  const height = turned ? meta.width : meta.height;
  if (width < 400 || height < 300) throw new ApiError(422, `This photo is very small (${width} × ${height} px) and would look blurry. Please use a photo at least 800 px wide.`);

  const id = randomBytes(9).toString('base64url').replace(/[-_]/g, 'x');
  let base = '';
  try {
    const sizes = await Promise.all(
      PHOTO_WIDTHS.map(async (target) => ({
        target,
        data: await image.clone().resize({ width: target, withoutEnlargement: true }).webp({ quality: target >= 1600 ? 80 : 76, effort: 4 }).toBuffer(),
      })),
    );
    const urls = await Promise.all(sizes.map(({ target, data }) => saveFile(`${id}-${target}.webp`, data)));
    // With cloud storage, every size shares one address prefix: ".../photos/<id>".
    base = urls[0] ? urls[0].replace(/-\d+\.webp$/, '') : '';
  } catch (error) {
    await deletePhotoFiles([{ id, base }]);
    console.error('[photos] Saving failed:', error);
    if (STORAGE_MISSING) {
      throw new ApiError(503, 'Photo storage is not set up on this website yet, so photos cannot be saved. The site administrator needs to connect Vercel Blob storage.');
    }
    throw new ApiError(500, 'The photo could not be saved just now. Please press Retry in a moment.');
  }

  await db().prepare('INSERT INTO photos (id, tour_id, width, height, base) VALUES (?, NULL, ?, ?, ?)').run(id, width, height, base);
  await cleanOrphans().catch((error) => console.error(error));
  return { id, width, height, alt: '', base };
}

function unreadable(file: File) {
  const isHeic = /\.(heic|heif)$/i.test(file.name) || /heic|heif/i.test(file.type);
  return new ApiError(
    422,
    isHeic
      ? 'This photo is in the iPhone HEIC format, which we cannot read. On the iPhone, go to Settings → Camera → Formats and choose "Most Compatible", or share the photo as JPG.'
      : 'We could not read this file as a photo. Please use a JPG, PNG or WebP image.',
  );
}

export async function deletePhotoFiles(photos: { id: string; base: string }[]) {
  await removeFiles(photos.flatMap(({ id, base }) => PHOTO_WIDTHS.map((w) => ({ name: `${id}-${w}.webp`, url: base ? `${base}-${w}.webp` : '' }))));
}

/** Photos uploaded but never saved to a tour (the form was abandoned) are removed after a day. */
async function cleanOrphans() {
  const rows = await db().prepare("SELECT id, base FROM photos WHERE tour_id IS NULL AND created_at < datetime('now', '-1 day')").all<{ id: string; base: string }>();
  if (!rows.length) return;
  await db().prepare(`DELETE FROM photos WHERE id IN (${rows.map(() => '?').join(',')})`).run(...rows.map((row) => row.id));
  await deletePhotoFiles(rows);
}
