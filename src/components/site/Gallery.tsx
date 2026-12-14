'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { photoSrcSet, photoUrl } from '@/lib/format';
import type { Photo } from '@/lib/types';
import { Icon } from '../Icon';
import { TourPhoto } from './TourPhoto';

export function Gallery({ photos, title }: { photos: Photo[]; title: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const [slide, setSlide] = useState(0);
  const stripRef = useRef<HTMLDivElement>(null);

  const onStripScroll = useCallback(() => {
    const strip = stripRef.current;
    if (!strip) return;
    setSlide(Math.round(strip.scrollLeft / strip.clientWidth));
  }, []);

  if (photos.length === 0) {
    return (
      <div className="gallery gallery--empty">
        <TourPhoto photo={null} sizes="100vw" fallbackLabel={title} />
      </div>
    );
  }

  const label = (index: number) => photos[index]!.alt || `${title}, photo ${index + 1} of ${photos.length}`;
  const mosaic = photos.slice(0, 3);

  return (
    <>
      {/* Phones: swipe through every photo */}
      <div className="gallery-strip">
        <div className="gallery-strip__track" ref={stripRef} onScroll={onStripScroll}>
          {photos.map((photo, index) => (
            <button key={photo.id} type="button" className="gallery-strip__item" onClick={() => setOpen(index)} aria-label={`Open ${label(index)}`}>
              <TourPhoto photo={photo} sizes="100vw" fallbackLabel={label(index)} />
            </button>
          ))}
        </div>
        {photos.length > 1 ? (
          <span className="gallery-strip__count" aria-hidden="true">
            {slide + 1} / {photos.length}
          </span>
        ) : null}
      </div>

      {/* Larger screens: one large photo and up to two beside it */}
      <div className={`gallery gallery--${mosaic.length}`}>
        {mosaic.map((photo, index) => (
          <button key={photo.id} type="button" className="gallery__item" onClick={() => setOpen(index)} aria-label={`Open ${label(index)}`}>
            <TourPhoto photo={photo} sizes={index === 0 ? '(max-width: 1200px) 66vw, 780px' : '400px'} fallbackLabel={label(index)} />
          </button>
        ))}
        {photos.length > 1 ? (
          <button type="button" className="gallery__all btn btn--sm" onClick={() => setOpen(0)}>
            <Icon name="image" size={16} /> See all {photos.length} photos
          </button>
        ) : null}
      </div>

      {open !== null ? <Lightbox photos={photos} start={open} title={title} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

function Lightbox({ photos, start, title, onClose }: { photos: Photo[]; start: number; title: string; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(start);
  const touchX = useRef<number | null>(null);
  const count = photos.length;
  const go = useCallback((step: number) => setIndex((current) => (current + step + count) % count), [count]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') go(1);
      if (event.key === 'ArrowLeft') go(-1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [go]);

  const photo = photos[index]!;
  return (
    <dialog
      ref={dialogRef}
      className="lightbox"
      aria-label={`${title} photos`}
      onClose={onClose}
      onClick={(event) => event.target === event.currentTarget && dialogRef.current?.close()}
      onTouchStart={(event) => (touchX.current = event.touches[0]?.clientX ?? null)}
      onTouchEnd={(event) => {
        const startX = touchX.current;
        const endX = event.changedTouches[0]?.clientX;
        if (startX !== null && endX !== undefined && Math.abs(endX - startX) > 50) go(endX < startX ? 1 : -1);
        touchX.current = null;
      }}
    >
      <div className="lightbox__bar">
        <span className="lightbox__count">
          {index + 1} of {count}
        </span>
        <button type="button" className="lightbox__close" onClick={() => dialogRef.current?.close()} autoFocus>
          <Icon name="x" size={22} />
          <span className="visually-hidden">Close photos</span>
        </button>
      </div>
      <figure className="lightbox__figure">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={photo.id} src={photoUrl(photo, 1600)} srcSet={photoSrcSet(photo)} sizes="100vw" alt={photo.alt || `${title}, photo ${index + 1}`} />
        {photo.alt ? <figcaption>{photo.alt}</figcaption> : null}
      </figure>
      {count > 1 ? (
        <>
          <button type="button" className="lightbox__nav lightbox__nav--prev" onClick={() => go(-1)}>
            <Icon name="chevronLeft" size={26} />
            <span className="visually-hidden">Previous photo</span>
          </button>
          <button type="button" className="lightbox__nav lightbox__nav--next" onClick={() => go(1)}>
            <Icon name="chevronRight" size={26} />
            <span className="visually-hidden">Next photo</span>
          </button>
        </>
      ) : null}
    </dialog>
  );
}
