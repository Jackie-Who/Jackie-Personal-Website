import { useImperativeHandle, useRef, useState } from 'react';
import Note from './Note';
import Pile from './Pile';
import { petals } from './petals';
import Snap from './Snap';
import { dayOf, monthOf, weekdayOf, type Memory, type Of, type Paper } from './types';

export interface TearHandle {
  tear: () => void;
}

interface Props {
  slide: Of<'day'>;
  /** Colour of the page torn off before this one; its scraps stay in the binding. */
  stub?: Paper;
  hint: boolean;
  ref?: React.Ref<TearHandle>;
  /** For a page with a camera: the photo saved to this account. */
  memory: Memory | null;
  onSaved: (m: Memory) => void;
  /** Called as the page comes away. */
  onTear: () => void;
}

const COMMIT_PX = 100;

/**
 * A tear-off calendar page. Drag it any direction to rip it off.
 *
 * `rw-day-back` and `rw-page` are siblings on purpose: the player slots
 * the next slide between them, so tearing the page really does reveal it.
 */
export default function Day({ slide, stub, hint, memory, onSaved, ref, onTear }: Props) {
  const page = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; dx: number; dy: number; moved: boolean } | null>(null);
  const [torn, setTorn] = useState(false);
  const gone = useRef(false);
  const [skipped, setSkipped] = useState(false);
  const { camera } = slide;
  // The camera page stays put until there is a photo, or she skips it.
  const locked = camera !== undefined && !memory && !skipped;

  const wiggle = () =>
    page.current?.animate([{ rotate: '0deg' }, { rotate: '1.6deg', translate: '0 9px' }, { rotate: '0deg' }], { duration: 380, easing: 'ease-in-out' });

  const rip = (dx: number) => {
    const el = page.current;
    if (!el || gone.current) return;
    gone.current = true;
    setTorn(true);
    const side = dx < 0 ? -1 : 1;
    el.style.transition = 'transform 640ms cubic-bezier(0.5, 0, 0.9, 0.6)';
    el.style.transform = `translate(${dx * 0.7 + side * 90}px, ${window.innerHeight * 1.15}px) rotate(${side * 34}deg)`;
    // Once only, for the last page of the year.
    const player = camera && el.closest<HTMLElement>('.rw');
    if (player) petals(player);
    onTear();
  };
  useImperativeHandle(ref, () => ({ tear: () => (locked ? wiggle() : rip(1)) }));

  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    const el = page.current;
    if (!d || !el || gone.current) return;
    d.dx = e.clientX - d.x;
    d.dy = e.clientY - d.y;
    if (!d.moved) {
      if (Math.hypot(d.dx, d.dy) < 10) return;
      d.moved = true;
      // Captured only once it is a drag, so taps still reach the photos.
      el.setPointerCapture(e.pointerId);
      el.style.transition = 'none';
      setTorn(true);
    }
    const lean = (d.dx < 0 ? -1 : 1) * Math.abs(d.dy) * 0.035;
    el.style.transform = `translate(${d.dx * 0.75}px, ${d.dy * 0.85}px) rotate(${d.dx * 0.06 + lean}deg)`;
  };

  const release = (cancelled: boolean) => {
    const d = drag.current;
    const el = page.current;
    drag.current = null;
    if (!d || !el || gone.current) return;
    if (!d.moved) {
      // A plain tap wiggles the page to show that it comes off.
      if (!cancelled) wiggle();
      return;
    }
    if (!cancelled && !locked && Math.hypot(d.dx, d.dy) > COMMIT_PX) return rip(d.dx);
    el.style.transition = 'transform 400ms cubic-bezier(0.3, 1.5, 0.5, 1)';
    el.style.transform = '';
    setTorn(false);
  };

  return (
    <>
      <div className="rw-day-back">
        <div className="rw-binding" aria-hidden="true">
          {Array.from({ length: 7 }, (_, i) => <i key={i} />)}
        </div>
      </div>
      <div
        ref={page}
        className="rw-page"
        data-paper={slide.paper}
        data-torn={torn || undefined}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          drag.current = { x: e.clientX, y: e.clientY, dx: 0, dy: 0, moved: false };
        }}
        onPointerMove={move}
        onPointerUp={(e) => ((e.target as Element).closest('.rw-pile, label, button') && !drag.current?.moved ? (drag.current = null) : release(false))}
        onPointerCancel={() => release(true)}
      >
        {stub && <span className="rw-stub" data-paper={stub} aria-hidden="true" />}
        <header>
          <p className="rw-month">{monthOf(slide.date)}</p>
          <p className="rw-daynum">{dayOf(slide.date)}</p>
          <p className="rw-weekday">{weekdayOf(slide.date)}</p>
        </header>
        <div className="rw-media">
          {camera ? (
            <Snap prompt={camera.prompt} skip={camera.skip} memory={memory} onSaved={onSaved} onSkip={locked ? () => setSkipped(true) : undefined} />
          ) : (
            <Pile photos={slide.photos} />
          )}
        </div>
        <div className="rw-story">
          <h2>{camera && memory ? camera.savedTitle : slide.title}</h2>
          {(slide.story || camera) && <p>{camera && !locked ? camera.savedStory : slide.story}</p>}
          {slide.note && <Note text={slide.note} taped />}
        </div>
      </div>
      {hint && !torn && <p className="rw-hint">Pull the page to tear it off</p>}
    </>
  );
}
