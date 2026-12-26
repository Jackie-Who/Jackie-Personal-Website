import { useRef, useState } from 'react';
import type { Photo } from './types';

const TILTS = [-3, 5, -7, 4, -5];

/** One photo. Landscape shots get a landscape frame instead of a hard crop. */
export function Shot({ photo }: { photo: Photo }) {
  const [wide, setWide] = useState(false);
  return (
    <img
      src={photo.src}
      alt={photo.alt}
      draggable={false}
      data-wide={wide || undefined}
      onLoad={(e) => setWide(e.currentTarget.naturalWidth > e.currentTarget.naturalHeight * 1.05)}
    />
  );
}

/** A pile of prints. Tapping sends the top one to the back. */
export default function Pile({ photos }: { photos: Photo[] }) {
  const [top, setTop] = useState(0);
  const [flying, setFlying] = useState(false);
  const down = useRef<[number, number] | null>(null);
  const n = photos.length;

  const flick = () => {
    if (n < 2 || flying) return;
    setFlying(true);
    window.setTimeout(() => {
      setTop((t) => (t + 1) % n);
      setFlying(false);
    }, 200);
  };

  const prints = photos.map((p, i) => {
    const depth = (i - top + n) % n;
    return (
      <span
        key={i}
        className="rw-print"
        style={{
          zIndex: n - depth,
          visibility: depth > 2 ? 'hidden' : undefined,
          transform: depth === 0 && flying ? 'translateX(68%) rotate(16deg)' : `rotate(${n === 1 ? -3 : TILTS[depth % TILTS.length]}deg)`,
        }}
      >
        <Shot photo={p} />
      </span>
    );
  });

  if (n < 2) return <div className="rw-pile">{prints}</div>;
  return (
    <button
      type="button"
      className="rw-pile"
      aria-label={`Photo ${top + 1} of ${n}. Show the next one.`}
      onPointerDown={(e) => (down.current = [e.clientX, e.clientY])}
      onClick={(e) => {
        // The end of a tear can land here; only a still tap counts.
        const d = down.current;
        if (d && e.detail > 0 && Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 10) return;
        flick();
      }}
    >
      {prints}
    </button>
  );
}
