'use client';

import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { photoUrl } from '@/lib/format';
import { MAX_PHOTOS_PER_TOUR, MAX_UPLOAD_MB, type Photo } from '@/lib/types';
import { Icon } from '../Icon';
import { useFeedback } from './Feedback';
import { looksLikePhoto, preparePhoto, uploadPhoto, UploadError } from './photo-upload';

export type PhotoItem = {
  key: string;
  status: 'ready' | 'uploading' | 'failed';
  photo?: Photo;
  /** The photo this one is replacing, kept until the new upload succeeds. */
  previous?: Photo;
  preview?: string;
  progress: number;
  error?: string;
  retryable?: boolean;
  file?: File;
  alt: string;
};

let keySeed = 0;
const newKey = () => `p${Date.now().toString(36)}${(keySeed++).toString(36)}`;

export const itemsFromPhotos = (photos: Photo[]): PhotoItem[] => photos.map((photo) => ({ key: photo.id, status: 'ready', photo, progress: 1, alt: photo.alt }));

export function PhotoManager({ items, setItems, error }: { items: PhotoItem[]; setItems: Dispatch<SetStateAction<PhotoItem[]>>; error?: string }) {
  const { toast } = useFeedback();
  const addInput = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const replaceKey = useRef<string | null>(null);
  const aborts = useRef(new Map<string, () => void>());
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [dropActive, setDropActive] = useState(false);
  const [captionFor, setCaptionFor] = useState<PhotoItem | null>(null);

  useEffect(() => {
    const pending = aborts.current;
    return () => pending.forEach((abort) => abort());
  }, []);

  const patch = useCallback((key: string, change: Partial<PhotoItem>) => setItems((list) => list.map((item) => (item.key === key ? { ...item, ...change } : item))), [setItems]);

  const start = useCallback(
    async (key: string, file: File) => {
      patch(key, { status: 'uploading', progress: 0, error: undefined });
      try {
        const blob = await preparePhoto(file);
        const name = blob === file ? file.name : file.name.replace(/\.\w+$/, '') + '.jpg';
        const { promise, abort } = uploadPhoto(blob, name, (progress) => patch(key, { progress }));
        aborts.current.set(key, abort);
        const photo = await promise;
        setItems((list) =>
          list.map((item) => {
            if (item.key !== key) return item;
            if (item.preview) URL.revokeObjectURL(item.preview);
            return { ...item, status: 'ready', photo, previous: undefined, preview: undefined, file: undefined, progress: 1 };
          }),
        );
      } catch (caught) {
        const failure = caught instanceof UploadError ? caught : new UploadError('This photo could not be uploaded. Please try again.', true);
        if (failure.message === 'Upload cancelled.') return;
        patch(key, { status: 'failed', error: failure.message, retryable: failure.retryable });
      } finally {
        aborts.current.delete(key);
      }
    },
    [patch, setItems],
  );

  function addFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList);
    const photos = files.filter(looksLikePhoto);
    if (photos.length < files.length) toast({ tone: 'error', message: `${files.length - photos.length === 1 ? 'One file is' : 'Some files are'} not a photo and ${files.length - photos.length === 1 ? 'was' : 'were'} skipped.` });
    const room = MAX_PHOTOS_PER_TOUR - items.length;
    if (room <= 0) {
      toast({ tone: 'error', message: `A tour can have up to ${MAX_PHOTOS_PER_TOUR} photos. Remove one to add another.` });
      return;
    }
    const accepted = photos.slice(0, room);
    if (photos.length > room) toast({ tone: 'info', message: `A tour can have up to ${MAX_PHOTOS_PER_TOUR} photos, so only the first ${room} were added.` });
    const fresh: PhotoItem[] = accepted.map((file) => ({ key: newKey(), status: 'uploading', progress: 0, file, preview: URL.createObjectURL(file), alt: '' }));
    setItems((list) => [...list, ...fresh]);
    fresh.forEach((item) => void start(item.key, item.file!));
  }

  function replaceWith(file: File) {
    const key = replaceKey.current;
    replaceKey.current = null;
    if (!key) return;
    if (!looksLikePhoto(file)) {
      toast({ tone: 'error', message: 'That file is not a photo. Please choose a JPG, PNG or WebP image.' });
      return;
    }
    const current = items.find((item) => item.key === key);
    if (!current) return;
    patch(key, { file, preview: URL.createObjectURL(file), previous: current.photo ?? current.previous, photo: undefined });
    void start(key, file);
  }

  function remove(item: PhotoItem) {
    aborts.current.get(item.key)?.();
    const index = items.findIndex((entry) => entry.key === item.key);
    setItems((list) => list.filter((entry) => entry.key !== item.key));
    if (item.status === 'ready' && item.photo) {
      toast({
        tone: 'info',
        message: 'Photo removed. It is deleted from the website when you save.',
        action: {
          label: 'Undo',
          run: () =>
            setItems((list) => {
              if (list.some((entry) => entry.key === item.key)) return list;
              const next = [...list];
              next.splice(Math.min(index, next.length), 0, item);
              return next;
            }),
        },
      });
    } else if (item.preview) {
      URL.revokeObjectURL(item.preview);
    }
  }

  function move(key: string, to: number) {
    setItems((list) => {
      const from = list.findIndex((item) => item.key === key);
      if (from < 0 || to < 0 || to >= list.length || from === to) return list;
      const next = [...list];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved!);
      return next;
    });
  }

  const uploading = items.filter((item) => item.status === 'uploading').length;
  const failed = items.filter((item) => item.status === 'failed').length;

  return (
    <div className="photos">
      <div
        className={`photo-grid${dropActive ? ' photo-grid--drop' : ''}`}
        onDragOver={(event) => {
          if (event.dataTransfer.types.includes('Files')) {
            event.preventDefault();
            setDropActive(true);
          }
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node)) setDropActive(false);
        }}
        onDrop={(event) => {
          if (event.dataTransfer.files.length) {
            event.preventDefault();
            setDropActive(false);
            addFiles(event.dataTransfer.files);
          }
        }}
      >
        {items.map((item, index) => {
          const shown = item.photo ? photoUrl(item.photo, 480) : item.preview;
          return (
            <div
              key={item.key}
              className={`photo-tile photo-tile--${item.status}${dragKey === item.key ? ' photo-tile--dragging' : ''}`}
              draggable={item.status === 'ready'}
              onDragStart={(event) => {
                setDragKey(item.key);
                event.dataTransfer.effectAllowed = 'move';
                event.dataTransfer.setData('text/plain', item.key);
              }}
              onDragEnd={() => setDragKey(null)}
              onDragOver={(event) => {
                if (dragKey && dragKey !== item.key) {
                  event.preventDefault();
                  move(dragKey, index);
                }
              }}
            >
              <div className="photo-tile__frame">
                {shown ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={shown} alt={item.alt || `Photo ${index + 1}`} draggable={false} onError={(event) => (event.currentTarget.style.visibility = 'hidden')} />
                ) : (
                  <Icon name="image" size={28} />
                )}
                {index === 0 ? <span className="photo-tile__cover">Cover photo</span> : null}
                {item.status === 'uploading' ? (
                  <div className="photo-tile__overlay" role="progressbar" aria-label="Uploading photo" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(item.progress * 100)}>
                    <span className="photo-tile__percent">{item.progress >= 0.99 ? 'Saving…' : `${Math.round(item.progress * 100)}%`}</span>
                    <span className="photo-tile__bar">
                      <span style={{ width: `${Math.max(4, item.progress * 100)}%` }} />
                    </span>
                  </div>
                ) : null}
                {item.status === 'failed' ? (
                  <div className="photo-tile__overlay photo-tile__overlay--failed">
                    <Icon name="alert" size={22} />
                    <span>Not uploaded</span>
                  </div>
                ) : null}
              </div>

              {item.status === 'failed' ? (
                <div className="photo-tile__failure">
                  <p>{item.error}</p>
                  <div className="photo-tile__failure-actions">
                    {item.retryable && item.file ? (
                      <button type="button" className="btn btn--sm" onClick={() => void start(item.key, item.file!)}>
                        Retry
                      </button>
                    ) : null}
                    {item.previous ? (
                      <button type="button" className="btn btn--sm btn--quiet" onClick={() => patch(item.key, { status: 'ready', photo: item.previous, previous: undefined, file: undefined, preview: undefined, error: undefined })}>
                        Keep old photo
                      </button>
                    ) : (
                      <button type="button" className="btn btn--sm btn--danger-quiet" onClick={() => remove(item)}>
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="photo-tile__bar-actions">
                  {item.alt ? <span className="photo-tile__caption" title={item.alt}>{item.alt}</span> : <span className="photo-tile__caption photo-tile__caption--empty">No caption</span>}
                  <PhotoMenu
                    label={`Photo ${index + 1} options`}
                    disabled={item.status !== 'ready'}
                    actions={[
                      index > 0 && { label: 'Make cover photo', icon: 'star', run: () => move(item.key, 0) },
                      index > 0 && { label: 'Move earlier', icon: 'chevronLeft', run: () => move(item.key, index - 1) },
                      index < items.length - 1 && { label: 'Move later', icon: 'chevronRight', run: () => move(item.key, index + 1) },
                      {
                        label: 'Replace photo',
                        icon: 'upload',
                        run: () => {
                          replaceKey.current = item.key;
                          replaceInput.current?.click();
                        },
                      },
                      { label: item.alt ? 'Edit caption' : 'Add caption', icon: 'chat', run: () => setCaptionFor(item) },
                      { label: 'Remove photo', icon: 'trash', danger: true, run: () => remove(item) },
                    ]}
                  />
                </div>
              )}
            </div>
          );
        })}

        {items.length < MAX_PHOTOS_PER_TOUR ? (
          <button type="button" className={`photo-add${items.length === 0 ? ' photo-add--first' : ''}`} onClick={() => addInput.current?.click()}>
            <span className="photo-add__icon">
              <Icon name="upload" size={24} />
            </span>
            <span className="photo-add__label">{items.length ? 'Add more photos' : 'Add photos'}</span>
            <span className="photo-add__hint">From your phone’s gallery or camera. You can pick several at once.</span>
          </button>
        ) : null}
      </div>

      <p className="photos__rules">
        JPG, PNG or WebP, up to {MAX_UPLOAD_MB} MB each, up to {MAX_PHOTOS_PER_TOUR} photos. The first photo is the cover shown on the website. {items.length > 1 ? 'Use ⋯ on a photo to change the order, or drag photos on a computer.' : ''}
      </p>
      {uploading ? (
        <p className="photos__status" role="status">
          <span className="spinner" aria-hidden="true" /> Uploading {uploading === 1 ? '1 photo' : `${uploading} photos`}. Please keep this page open.
        </p>
      ) : null}
      {failed ? (
        <p className="photos__status photos__status--error" role="alert">
          <Icon name="alert" size={16} /> {failed === 1 ? '1 photo was' : `${failed} photos were`} not uploaded. Retry or remove {failed === 1 ? 'it' : 'them'} before saving.
        </p>
      ) : null}
      {error ? (
        <p className="field__error">
          <Icon name="alert" size={16} /> <span>{error}</span>
        </p>
      ) : null}

      <input
        ref={addInput}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/*"
        multiple
        hidden
        onChange={(event) => {
          if (event.target.files?.length) addFiles(event.target.files);
          event.target.value = '';
        }}
      />
      <input
        ref={replaceInput}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/*"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) replaceWith(file);
          event.target.value = '';
        }}
      />

      {captionFor ? (
        <CaptionDialog
          item={captionFor}
          onClose={(value) => {
            if (value !== null) patch(captionFor.key, { alt: value });
            setCaptionFor(null);
          }}
        />
      ) : null}
    </div>
  );
}

type MenuAction = { label: string; icon: 'star' | 'chevronLeft' | 'chevronRight' | 'upload' | 'chat' | 'trash'; danger?: boolean; run: () => void };

function PhotoMenu({ label, actions, disabled }: { label: string; actions: (MenuAction | false)[]; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const list = actions.filter(Boolean) as MenuAction[];

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => !root.current?.contains(event.target as Node) && setOpen(false);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        root.current?.querySelector<HTMLButtonElement>('.photo-menu__toggle')?.focus();
      }
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    root.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="photo-menu" ref={root}>
      <button type="button" className="photo-menu__toggle" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((value) => !value)} disabled={disabled}>
        <Icon name="more" size={20} />
        <span className="visually-hidden">{label}</span>
      </button>
      {open ? (
        <div className="photo-menu__list" role="menu" aria-label={label}>
          {list.map((action) => (
            <button
              key={action.label}
              type="button"
              role="menuitem"
              className={`photo-menu__item${action.danger ? ' photo-menu__item--danger' : ''}`}
              onClick={() => {
                setOpen(false);
                action.run();
              }}
            >
              <Icon name={action.icon} size={17} />
              {action.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function CaptionDialog({ item, onClose }: { item: PhotoItem; onClose: (value: string | null) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [value, setValue] = useState(item.alt);
  const done = useRef(false);
  const finish = (result: string | null) => {
    if (done.current) return;
    done.current = true;
    ref.current?.close();
    onClose(result);
  };
  useEffect(() => ref.current?.showModal(), []);
  const save = () => finish(value.trim().replace(/\s+/g, ' ').slice(0, 160));
  const shown = item.photo ? photoUrl(item.photo, 480) : item.preview;
  return (
    <dialog ref={ref} className="dialog" aria-labelledby="caption-title" onClose={() => finish(null)}>
      {/* Not a <form>: this dialog sits inside the tour form, and forms cannot nest. */}
      <div>
        <div className="dialog__body">
          <h2 id="caption-title" className="dialog__title">
            Photo caption
          </h2>
          {shown ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="dialog__photo" src={shown} alt="" />
          ) : null}
          <label className="field">
            <span className="field__label">What is in this photo?</span>
            <span className="field__hint">Shown under the photo when it is opened large, and read aloud to visitors who use screen readers. For example: “Sunrise from the houseboat on Dal Lake”.</span>
            <input
              className="input"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  save();
                }
              }}
              maxLength={160}
              autoFocus
            />
          </label>
        </div>
        <div className="dialog__actions">
          <button type="button" className="btn" onClick={() => finish(null)}>
            Cancel
          </button>
          <button type="button" className="btn btn--primary" onClick={save}>
            Save caption
          </button>
        </div>
      </div>
    </dialog>
  );
}
