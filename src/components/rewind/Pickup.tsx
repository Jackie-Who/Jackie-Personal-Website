import Meadow from './Meadow';
import type { Of } from './types';

/**
 * Picking something up in Blue Protocol: Star Resonance.
 * Copied from the game: a white glint over the item, the dark "gather" prompt
 * that turns gold while a ring runs round its hand, then rows on the left with
 * an icon, a name in its rarity colour, and "x1".
 */
export default function Pickup({ slide, step, moving }: { slide: Of<'items'>; step: number; moving: boolean }) {
  const got = step > 0;
  return (
    <div className="rw-field" data-got={got || undefined}>
      <Meadow moving={moving}>
        <i className="rw-glint" />
        <i className="rw-motes" />
      </Meadow>
      <div className="rw-pad">
        <p className="rw-ask">{slide.heading}</p>
        <h2>{slide.title}</h2>
      </div>
      <p className="rw-gather" aria-hidden={got}>
        <span className="rw-gather-cap">
          <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M3 20c5-1 8-5 13-10l5-4c2-1 4 1 3 3l-3 4 5-2c3-1 4 2 2 4l-8 7c-4 4-9 4-13 2l-4 3z" /></svg>
          <svg className="rw-gather-ring" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="25.5" pathLength="1" /></svg>
        </span>
        <span className="rw-gather-bar">{slide.action}</span>
      </p>
      <ul className="rw-got" aria-live="polite">
        {got &&
          slide.items.map((it, i) => (
            <li key={it.name} style={{ '--i': i } as React.CSSProperties}>
              <img src="/rewind/field/serum-small.webp" alt="" draggable={false} />
              <span>{it.name}</span> x{it.count}
            </li>
          ))}
      </ul>
      {got && <p className="rw-caption">{slide.caption}</p>}
    </div>
  );
}
