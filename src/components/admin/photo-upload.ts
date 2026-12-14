import { MAX_UPLOAD_MB, type Photo } from '@/lib/types';

/**
 * Phone photos are often 5–15 MB. Before uploading we redraw them at most
 * 2400 px on the long side (applying the camera's rotation), which makes
 * uploads several times faster on mobile data without visible loss.
 */
const MAX_EDGE = 2400;

export function looksLikePhoto(file: File) {
  return file.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif|avif|gif)$/i.test(file.name);
}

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
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext('2d');
    if (!context) return file;
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
    return blob && blob.size < file.size * 1.2 ? blob : file;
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
    if (blob.size > MAX_UPLOAD_MB * 1024 * 1024) {
      reject(new UploadError(`This photo is larger than ${MAX_UPLOAD_MB} MB. Please choose a smaller one.`, false));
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
