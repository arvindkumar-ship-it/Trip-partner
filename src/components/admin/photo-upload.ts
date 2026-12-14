import type { Photo } from '@/lib/types';

/**
 * Phone photos are often 5–15 MB. Before uploading we redraw them at most
 * 2400 px on the long side (applying the camera's rotation), which makes
 * uploads several times faster on mobile data without visible loss.
 */
const MAX_EDGE = 2400;

export function looksLikePhoto(file: File) {
  return file.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif|avif|gif)$/i.test(file.name);
}

/** Hosting platforms cap one upload at about 4.5 MB; staying under 4 MB keeps every upload safe. */
export const MAX_SEND_BYTES = 4 * 1024 * 1024;

export async function preparePhoto(file: File): Promise<Blob> {
  if (typeof createImageBitmap !== 'function') return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    return file; // The browser cannot read it (for example HEIC on Android Chrome); the server will explain.
  }
  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const small = file.size < 2.5 * 1024 * 1024;
    if (scale === 1 && small && /^image\/(jpeg|webp)$/.test(file.type)) return file;

    const encode = async (factor: number, quality: number) => {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * factor));
      canvas.height = Math.max(1, Math.round(bitmap.height * factor));
      const context = canvas.getContext('2d');
      if (!context) return null;
      context.imageSmoothingQuality = 'high';
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    };

    // Try full quality first; step down only if the photo is still too large to send.
    for (const [factor, quality] of [
      [scale, 0.88],
      [scale * 0.8, 0.8],
      [scale * 0.6, 0.75],
    ] as const) {
      const blob = await encode(factor, quality);
      if (!blob) return file;
      if (blob.size <= MAX_SEND_BYTES) return blob.size < file.size * 1.2 || file.size > MAX_SEND_BYTES ? blob : file;
    }
    return file;
  } finally {
    bitmap.close();
  }
}

export class UploadError extends Error {
  constructor(
    message: string,
    readonly retryable: boolean,
  ) {
    super(message);
  }
}

export function uploadPhoto(blob: Blob, name: string, onProgress: (fraction: number) => void): { promise: Promise<Photo>; abort: () => void } {
  const xhr = new XMLHttpRequest();
  const promise = new Promise<Photo>((resolve, reject) => {
    if (blob.size > MAX_SEND_BYTES) {
      reject(new UploadError('This photo is too large to upload and could not be made smaller here. Please save it as a JPG (or take a screenshot of it) and add that instead.', false));
      return;
    }
    const form = new FormData();
    form.append('photo', blob, name);
    xhr.open('POST', '/api/admin/photos');
    xhr.timeout = 180_000;
    xhr.upload.onprogress = (event) => event.lengthComputable && onProgress(event.loaded / event.total);
    xhr.onload = () => {
      let data: { photo?: Photo; error?: string } = {};
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        /* not JSON */
      }
      if (xhr.status >= 200 && xhr.status < 300 && data.photo) resolve(data.photo);
      else if (xhr.status === 413) reject(new UploadError('This photo is too large to upload. Please save it as a JPG and add that instead.', false));
      else if (xhr.status === 401) reject(new UploadError('Your session has ended. Open the control panel in a new tab, sign in, then come back and press Retry.', true));
      else reject(new UploadError(data.error || `Upload failed (error ${xhr.status}). Please try again.`, xhr.status >= 500 || xhr.status === 0));
    };
    xhr.onerror = () => reject(new UploadError('The upload stopped. Please check your internet connection and press Retry.', true));
    xhr.ontimeout = () => reject(new UploadError('The upload took too long. Please check your internet connection and press Retry.', true));
    xhr.onabort = () => reject(new UploadError('Upload cancelled.', false));
    xhr.send(form);
  });
  return { promise, abort: () => xhr.abort() };
}
