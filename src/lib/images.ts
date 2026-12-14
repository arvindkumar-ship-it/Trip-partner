import 'server-only';
import { randomBytes } from 'node:crypto';
import { unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { ApiError } from './api';
import { db, UPLOAD_DIR } from './db';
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
  try {
    for (const target of PHOTO_WIDTHS) {
      const output = await image.clone().resize({ width: target, withoutEnlargement: true }).webp({ quality: target >= 1600 ? 80 : 76, effort: 4 }).toBuffer();
      await writeFile(join(UPLOAD_DIR, `${id}-${target}.webp`), output);
    }
  } catch (error) {
    await deletePhotoFiles([id]);
    console.error(error);
    throw unreadable(file);
  }

  db().prepare('INSERT INTO photos (id, tour_id, width, height) VALUES (?, NULL, ?, ?)').run(id, width, height);
  void cleanOrphans();
  return { id, width, height, alt: '' };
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

export async function deletePhotoFiles(ids: string[]) {
  await Promise.all(ids.flatMap((id) => PHOTO_WIDTHS.map((w) => unlink(join(UPLOAD_DIR, `${id}-${w}.webp`)).catch(() => undefined))));
}

/** Photos uploaded but never saved to a tour (the form was abandoned) are removed after a day. */
async function cleanOrphans() {
  const rows = db().prepare("SELECT id FROM photos WHERE tour_id IS NULL AND created_at < datetime('now', '-1 day')").all() as { id: string }[];
  if (!rows.length) return;
  const ids = rows.map((row) => row.id);
  db().prepare(`DELETE FROM photos WHERE id IN (${ids.map(() => '?').join(',')})`).run(...ids);
  await deletePhotoFiles(ids);
}
