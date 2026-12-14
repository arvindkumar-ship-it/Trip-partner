import { photoSrcSet, photoUrl } from '@/lib/format';
import type { Photo } from '@/lib/types';

/**
 * A tour photo at the right size for the screen. When a tour has no photo yet,
 * a quiet panel with the place name keeps the layout intact.
 */
export function TourPhoto({
  photo,
  sizes,
  fallbackLabel,
  priority = false,
  className = '',
}: {
  photo: Photo | null | undefined;
  sizes: string;
  fallbackLabel: string;
  priority?: boolean;
  className?: string;
}) {
  if (!photo) {
    return (
      <div className={`photo-fallback ${className}`} role="img" aria-label={`${fallbackLabel} (photo coming soon)`}>
        <svg width="34" height="34" viewBox="0 0 32 32" aria-hidden="true">
          <path d="M3 25 L12 10 L17.5 19 L21 14 L29 25 Z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
        <span>{fallbackLabel}</span>
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={className}
      src={photoUrl(photo, 960)}
      srcSet={photoSrcSet(photo)}
      sizes={sizes}
      width={photo.width}
      height={photo.height}
      alt={photo.alt || fallbackLabel}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      decoding="async"
    />
  );
}
