import 'server-only';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { del, put } from '@vercel/blob';
import { UPLOAD_DIR } from './db';

/**
 * Where photo files are kept:
 * - BLOB_READ_WRITE_TOKEN set (production on Vercel): Vercel Blob, served from its CDN.
 * - Otherwise: DATA_DIR/uploads on this server's disk, served by /media/[file].
 */
export const USES_BLOB = !!process.env.BLOB_READ_WRITE_TOKEN;

/** On Vercel the server's own disk is read-only, so photos need Blob storage. */
export const STORAGE_MISSING = !!process.env.VERCEL && !USES_BLOB;

/** Saves one file. Returns the public URL (Vercel Blob) or '' (served from /media). */
export async function saveFile(name: string, data: Buffer): Promise<string> {
  if (USES_BLOB) {
    const blob = await put(`photos/${name}`, data, {
      access: 'public',
      contentType: 'image/webp',
      addRandomSuffix: false,
      allowOverwrite: true,
      cacheControlMaxAge: 31_536_000,
    });
    return blob.url;
  }
  if (STORAGE_MISSING) throw new Error('Photo storage is not connected: add a Vercel Blob store to this project and redeploy.');
  await mkdir(UPLOAD_DIR, { recursive: true });
  await writeFile(join(UPLOAD_DIR, name), data);
  return '';
}

/** Removes files by their stored location. Missing files are ignored. */
export async function removeFiles(entries: { name: string; url: string }[]): Promise<void> {
  const remote = entries.filter((entry) => entry.url).map((entry) => entry.url);
  const local = entries.filter((entry) => !entry.url).map((entry) => entry.name);
  await Promise.all([
    remote.length && USES_BLOB ? del(remote).catch((error) => console.error('Could not delete photos from storage', error)) : undefined,
    ...local.map((name) => unlink(join(UPLOAD_DIR, name)).catch(() => undefined)),
  ]);
}
