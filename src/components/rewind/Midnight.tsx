import { useMemo, useRef, useState } from 'react';
import Clock from './Clock';
import { confetti } from './confetti';
import SavePhoto from './SavePhoto';
import { photosIn, type Memory, type Of, type Photo, type RewindContent } from './types';

interface Props {
  content: RewindContent;
  slide: Of<'midnight'>;
  memory: Memory | null;
  onReplay: () => void;
  /** Runs just before signing out. */
  onLogOut: () => void;
}

const TILES = 32;

/** She winds the last minute herself, then: confetti and every photo of the year. */
export default function Midnight({ content, slide, memory, onReplay, onLogOut }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const dial = useRef<HTMLDivElement>(null);
  const angle = useRef<number | null>(null);
  const [wound, setWound] = useState(0); // seconds, 0 to 60
  const [done, setDone] = useState(false);
  const wall = useMemo(() => scramble(content.slides.filter((s) => s.kind !== 'character').flatMap(photosIn), TILES), [content]);

  const strike = () => {
    if (done) return;
    angle.current = null;
    setDone(true);
    const host = root.current?.parentElement;
    if (!host) return;
    confetti(host);
    window.setTimeout(() => host.isConnected && confetti(host, 90), 1100);
  };

  const angleAt = (e: React.PointerEvent) => {
    const b = dial.current!.getBoundingClientRect();
    return (Math.atan2(e.clientX - b.left - b.width / 2, b.top + b.height / 2 - e.clientY) * 180) / Math.PI;
  };
  const onMove = (e: React.PointerEvent) => {
    if (angle.current === null) return;
    const to = angleAt(e);
    // The short way round, so crossing the top doesn't jump a whole turn.
    const turn = ((to - angle.current + 540) % 360) - 180;
    angle.current = to;
    const next = Math.min(60, Math.max(0, wound + turn / 6));
    setWound(next);
    if (next > 59.3) strike();
  };

  if (!done) {
    return (
      <div ref={root} className="rw-pad rw-wind">
        <h2>{slide.prompt}</h2>
        <div
          ref={dial}
          className="rw-dial"
          data-own-touch
          onPointerDown={(e) => {
            angle.current = angleAt(e);
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={onMove}
          onPointerUp={() => (angle.current = null)}
          onPointerCancel={() => (angle.current = null)}
        >
          <Clock minutesLeft={1 - wound / 60} seconds={wound} live />
        </div>
        <p className="rw-line">{slide.hint}</p>
        <button type="button" className="rw-skip" onClick={strike}>Do it for me</button>
      </div>
    );
  }

  return (
    <div className="rw-midnight">
      <div className="rw-wall">
        {memory && <img className="rw-wall-new" src={memory.src} alt="" draggable={false} style={{ '--i': 6, '--tilt': '3deg' } as React.CSSProperties} />}
        {memory && <SavePhoto src={memory.src} />}
        {wall.map((p, i) => (
          <img key={i} src={p.src} alt="" draggable={false} style={{ '--i': (i * 7) % 24, '--tilt': `${((i * 37) % 13) - 6}deg` } as React.CSSProperties} />
        ))}
      </div>
      <div className="rw-toast">
        <h2>{slide.title}</h2>
        <form className="rw-end" method="post" action="/api/secret/logout" onSubmit={onLogOut}>
          <button type="button" className="rw-btn" onClick={onReplay}>Start over</button>
          <button type="submit" className="rw-skip">Log out</button>
        </form>
      </div>
    </div>
  );
}

/** Fills the wall in random order, reshuffling each time the photos run out. */
function scramble(photos: Photo[], count: number): Photo[] {
  const out: Photo[] = [];
  while (photos.length && out.length < count) {
    const round = [...photos];
    for (let i = round.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [round[i], round[j]] = [round[j], round[i]];
    }
    out.push(...round);
  }
  return out.slice(0, count);
}
