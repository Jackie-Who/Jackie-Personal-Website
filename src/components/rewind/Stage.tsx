import { useEffect, useRef, useState } from 'react';
import Pile from './Pile';
import type { Of } from './types';

/** The way out of a quiet part: the dark warms up as a spotlight comes on. */
export function Lights({ slide }: { slide: Of<'lights'> }) {
  return (
    <div className="rw-lights">
      <div className="rw-beam" aria-hidden="true" />
      <div className="rw-pad rw-center">
        {slide.lines.map((l, i) => <p key={i} style={{ '--i': i } as React.CSSProperties}>{l}</p>)}
      </div>
    </div>
  );
}

interface Props {
  slide: Of<'stage'>;
  active: boolean;
  /** Stops the music while the video is playing. */
  onSound: (on: boolean) => void;
  onNext: () => void;
}

/** The painted venue and velvet, for loading a few slides early. */
export const stageImages = () => [window.matchMedia('(min-aspect-ratio: 4/5)').matches ? 'back-wide' : 'back-tall', 'curtain', 'valance', 'crowd-far', 'crowd-near'].map((n) => `/rewind/stage/${n}.webp`);

const videoId = (link: string) => /(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/)([\w-]{11})/.exec(link)?.[1];

interface YouTube {
  Player: new (frame: HTMLIFrameElement, options: { events: { onStateChange: (e: { data: number }) => void } }) => unknown;
}
type YouTubeWindow = Window & { YT?: Partial<YouTube>; onYouTubeIframeAPIReady?: () => void };

let youtube: Promise<YouTube> | undefined;
/** YouTube's own script, the only way to hear when its video plays or stops. */
function loadYouTube(): Promise<YouTube> {
  youtube ??= new Promise<YouTube>((resolve, reject) => {
    const w = window as YouTubeWindow;
    w.onYouTubeIframeAPIReady = () => resolve(w.YT as YouTube);
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => {
      youtube = undefined; // try again next time
      s.remove();
      reject(new Error('YouTube did not load'));
    };
    document.head.append(s);
  });
  return youtube;
}
const ENDED = 0;
const PLAYING = 1;
const PAUSED = 2;
const BUFFERING = 3;

/** A theatre curtain. Pull it open (or tap) for a YouTube video and photos. */
export function Stage({ slide, active, onSound, onNext }: Props) {
  const [open, setOpen] = useState(false);
  const [pull, setPull] = useState(0); // 0 closed, 1 open
  const from = useRef<{ x: number; dir: number } | null>(null);
  const id = videoId(slide.youtube);

  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (!active || !id) return;
    let gone = false;
    loadYouTube()
      .then((yt) => {
        if (gone || !frame.current) return;
        new yt.Player(frame.current, {
          events: {
            onStateChange: ({ data }) => {
              if (gone) return;
              if (data === PLAYING || data === BUFFERING) onSound(true);
              else if (data === PAUSED || data === ENDED) onSound(false);
            },
          },
        });
      })
      .catch(() => {});
    return () => {
      gone = true;
      onSound(false);
    };
  }, [active, id, onSound]);

  const raise = () => {
    setPull(1);
    setOpen(true);
  };
  const end = (e: React.PointerEvent) => {
    const f = from.current;
    from.current = null;
    if (!f || open) return;
    if (pull > 0.18 || Math.abs(e.clientX - f.x) < 10) raise();
    else setPull(0);
  };

  return (
    <div
      className="rw-stage"
      data-open={open || undefined}
      data-pulling={(!open && pull > 0) || undefined}
      style={{ '--pull': pull } as React.CSSProperties}
      onPointerDown={(e) => {
        if (open || !e.isPrimary) return;
        // Pulling either curtain outwards opens both.
        from.current = { x: e.clientX, dir: e.clientX < window.innerWidth / 2 ? -1 : 1 };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const f = from.current;
        if (f && !open) setPull(Math.min(0.9, Math.max(0, ((e.clientX - f.x) * f.dir) / Math.min(320, window.innerWidth * 0.8))));
      }}
      onPointerUp={end}
      onPointerCancel={() => {
        from.current = null;
        if (!open) setPull(0);
      }}
    >
      <div className="rw-venue" aria-hidden="true"><i /><i /></div>
      <div className="rw-pad rw-show" inert={!open}>
        <div>
          <p className="rw-ask">{slide.heading}</p>
          <h2>{slide.title}</h2>
        </div>
        <div className="rw-tv">
          {active && id && (
            <iframe
              ref={frame}
              src={`https://www.youtube-nocookie.com/embed/${id}?playsinline=1&rel=0&enablejsapi=1`}
              title={slide.title}
              allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          )}
        </div>
        <p className="rw-turn">{slide.turn}</p>
        <div className="rw-media"><Pile photos={slide.photos} /></div>
        <button type="button" className="rw-btn" onClick={onNext}>Keep going</button>
      </div>
      <div className="rw-curtain" aria-hidden="true"><i /><i /><b /></div>
      {!open && (
        <div className="rw-curtain-call">
          <p>{slide.hint}</p>
          <button type="button" className="rw-btn rw-focus-only" onClick={raise}>Open the curtain</button>
        </div>
      )}
    </div>
  );
}
