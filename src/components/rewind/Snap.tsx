import { useEffect, useState } from 'react';
import type { Memory } from './types';

/** Set while the camera is open: iPhones sometimes reload the page behind it. */
export const CAMERA_KEY = 'rewind-camera';
const MAX_EDGE = 2048;

interface Props {
  prompt: string;
  skip: string;
  memory: Memory | null;
  onSaved: (m: Memory) => void;
  /** Absent once there is nothing left to skip. */
  onSkip?: () => void;
}

/**
 * Opens the phone's own camera, because it has the flash and the flip
 * button, then saves the photo to the signed-in account straight away
 * (the camera already asks "Use Photo or Retake"). One already on the
 * phone works too.
 */
export default function Snap({ prompt, skip, memory, onSaved, onSkip }: Props) {
  const [draft, setDraft] = useState<{ blob: Blob; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => () => {
    if (draft) URL.revokeObjectURL(draft.url);
  }, [draft]);

  const save = async (blob: Blob) => {
    setBusy(true);
    setError('');
    try {
      const r = await fetch('/api/secret/memory', { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: blob });
      const data = (await r.json().catch(() => ({}))) as Memory & { error?: string };
      if (!r.ok) throw new Error(data.error);
      onSaved({ src: data.src, takenAt: data.takenAt });
    } catch (e) {
      setError((e instanceof Error && !(e instanceof TypeError) && e.message) || 'No connection, so it hasn’t saved yet.');
    } finally {
      setBusy(false);
    }
  };

  const picked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // so the same photo can be picked twice
    remember(false);
    if (!file) return;
    // Large photos take a moment to shrink, so say so from the start.
    setBusy(true);
    setError('');
    try {
      const blob = await shrink(file);
      setDraft({ blob, url: URL.createObjectURL(blob) });
      await save(blob);
    } catch {
      setError('That photo couldn’t be opened. Try another one.');
      setBusy(false);
    }
  };

  // Without `capture`, phones offer the photo library instead.
  const input = (label: string, className: string, capture?: 'environment') => (
    <label className={className}>
      {label}
      <input type="file" accept="image/*" capture={capture} onClick={() => remember(true)} onChange={picked} />
    </label>
  );
  const camera = (label: string, className: string) => input(label, className, 'environment');

  const src = draft?.url ?? memory?.src;
  return (
    <div className="rw-snap">
      <div className="rw-frame" data-empty={src ? undefined : ''}>
        {src ? (
          <img src={src} alt="The two of you" draggable={false} />
        ) : (
          <>
            <svg viewBox="0 0 64 52" aria-hidden="true">
              <path d="M6 12h12l5-8h18l5 8h12a4 4 0 0 1 4 4v28a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V16a4 4 0 0 1 4-4z" />
              <circle cx="32" cy="29" r="11" />
            </svg>
            {camera(prompt, 'rw-btn')}
            {input('Upload one instead', 'rw-link')}
          </>
        )}
      </div>
      <div className="rw-snap-foot" role="status">
        {busy ? (
          'Saving'
        ) : error ? (
          <>
            <span>{error}</span>
            {draft && <button type="button" onClick={() => save(draft.blob)}>Try again</button>}
            {camera('Retake', 'rw-link')}
            {input('Upload', 'rw-link')}
            {onSkip && <button type="button" onClick={onSkip}>{skip}</button>}
          </>
        ) : src ? (
          <>
            <span>Saved</span>
            {camera('Retake', 'rw-link')}
            {input('Upload', 'rw-link')}
          </>
        ) : (
          onSkip && <button type="button" onClick={onSkip}>{skip}</button>
        )}
      </div>
    </div>
  );
}

function remember(on: boolean) {
  try {
    if (on) sessionStorage.setItem(CAMERA_KEY, '1');
    else sessionStorage.removeItem(CAMERA_KEY);
  } catch {
    /* storage blocked */
  }
}

/** Resizes to a JPEG, which also drops the location stored in the photo. */
async function shrink(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    const ctx = c.getContext('2d');
    if (!ctx) throw new Error('no canvas');
    ctx.fillStyle = '#fff'; // or see-through pictures turn black
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.88));
    if (!blob) throw new Error('no blob');
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}
