import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { UPLOAD_DIR } from '@/lib/db';

/** Serves uploaded photos. Names are random and never reused, so they can be cached forever. */
export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!/^[A-Za-z0-9]{6,32}-(480|960|1600)\.webp$/.test(file)) return new Response('Not found', { status: 404 });
  try {
    const body = await readFile(join(UPLOAD_DIR, file));
    return new Response(new Uint8Array(body), {
      headers: {
        'Content-Type': 'image/webp',
        'Content-Length': String(body.length),
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch {
    return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }
}
