import { useEffect, useRef, useState } from 'react';

const PHOTO = '/api/secret/memory';
const NAME = 'our-photo.jpg';

/** iPads say they are Macs, but Macs have no touch screen. */
const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/**
 * Saves the picture just taken. It is a plain download link, which on
 * Android lands in the gallery. On an iPhone a download goes to Files
 * instead, so there it opens the share sheet, which has "Save Image".
 */
export default function SavePhoto({ src }: { src: string }) {
  const photo = useRef<File | null>(null);
  const tapped = useRef(-Infinity);
  const [failed, setFailed] = useState(false);

  const load = async () => {
    const r = await fetch(PHOTO);
    if (!r.ok) throw new Error(String(r.status));
    photo.current = new File([await r.blob()], NAME, { type: 'image/jpeg' });
    return photo.current;
  };

  // iPhones only open the sheet straight after a tap, so have it ready.
  useEffect(() => {
    photo.current = null;
    if (isApple()) load().catch(() => {});
  }, [src]);

  const share = (file: File) => {
    const download = () => window.location.assign(PHOTO);
    if (!navigator.canShare?.({ files: [file] })) return download();
    // Nothing waits for this: some iPhones never report back after "Save
    // Image", and refuse to open the sheet again until the page reloads.
    navigator.share({ files: [file] }).catch((e: unknown) => {
      if ((e as Error)?.name !== 'AbortError') download();
    });
  };

  const onClick = (e: React.MouseEvent) => {
    const again = e.timeStamp - tapped.current < 1000;
    if (again || isApple()) e.preventDefault();
    if (again) return;
    tapped.current = e.timeStamp;
    if (!isApple()) return;
    setFailed(false);
    if (photo.current) share(photo.current);
    else load().then(share, () => setFailed(true));
  };

  return (
    <a className="rw-save" href={PHOTO} download={NAME} draggable={false} onClick={onClick}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" /></svg>
      <span role="status">{failed ? 'Try again' : 'Save photo'}</span>
    </a>
  );
}
