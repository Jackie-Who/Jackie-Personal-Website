import type { Of } from './types';

/**
 * Picking something up in Blue Protocol: Star Resonance.
 * Copied from the game: the glowing "gather" prompt beside the item, then
 * rows on the left with an icon, a name in its rarity colour, and "x1".
 */
export default function Pickup({ slide, step }: { slide: Of<'items'>; step: number }) {
  const got = step > 0;
  return (
    <div className="rw-field" data-got={got || undefined}>
      <svg className="rw-meadow" viewBox="0 0 400 520" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
        <path d="M0 70q90-60 190-24t210-30v504H0z" fill="#8fbf5a" />
        <path d="M0 150q130-60 230-14t170-22v406H0z" fill="#74a944" />
        <path d="M0 262q150-52 400-8v266H0z" fill="#5d9336" />
        <g fill="#c9c6bd"><path d="m46 196 58-10 22 14-50 14zM96 236l66-8 16 18-64 10zM150 284l78-6 14 22-80 8zM214 344l92-4 10 26-96 8z" /></g>
        <g stroke="#3f7526" strokeWidth="4" strokeLinecap="round"><path d="M40 330l-6-22M50 330l2-26M60 330l9-20M340 236l-6-20M350 236l2-24M360 236l9-18M330 440l-6-22M340 440l2-26M350 440l9-20" /></g>
        <g fill="#fff"><circle cx="322" cy="196" r="7" /><circle cx="336" cy="188" r="7" /><circle cx="334" cy="202" r="7" /><circle cx="70" cy="404" r="7" /><circle cx="84" cy="396" r="7" /><circle cx="82" cy="410" r="7" /></g>
      </svg>
      <div className="rw-pad">
        <p className="rw-ask">{slide.heading}</p>
        <h2>{slide.title}</h2>
      </div>
      <div className="rw-find" aria-hidden={got}>
        <Bottle />
        <p className="rw-gather">
          <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M3 20c5-1 8-5 13-10l5-4c2-1 4 1 3 3l-3 4 5-2c3-1 4 2 2 4l-8 7c-4 4-9 4-13 2l-4 3z" /></svg>
          {slide.action}
        </p>
      </div>
      <ul className="rw-got" aria-live="polite">
        {got &&
          slide.items.map((it, i) => (
            <li key={it.name} style={{ '--i': i } as React.CSSProperties}>
              <Bottle />
              <span>{it.name}</span> x{it.count}
            </li>
          ))}
      </ul>
      {got && <p className="rw-caption">{slide.caption}</p>}
    </div>
  );
}

/** Drawn from the Fire Serum in the game. */
function Bottle() {
  return (
    <svg className="rw-bottle" viewBox="0 0 120 290" aria-hidden="true">
      <path d="M45 44h30v42c0 24 31 34 31 74v100q0 18-18 18H32q-18 0-18-18V160c0-40 31-50 31-74z" fill="#e9f1f2" fillOpacity=".72" stroke="#fff" strokeWidth="4" />
      <path d="M31 112h58c9 11 13 26 13 48v98q0 15-15 15H33q-15 0-15-15v-98c0-22 4-37 13-48z" fill="#e0512f" />
      <path d="M31 112h58l5 9H26z" fill="#f58a63" />
      <path d="M88 122c8 12 10 24 10 40v92q0 12-10 15 4-60 0-147z" fill="#b3341a" />
      <path d="M28 132c-5 12-6 22-6 34v82" fill="none" stroke="#ffc3a8" strokeWidth="5" strokeLinecap="round" />
      <path d="M53 50v40c0 8-5 14-10 19" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <path d="M46 26h28v22H46z" fill="#c99a63" /><path d="M46 38h28v6H46z" fill="#a97a45" />
      <rect x="42" y="8" width="36" height="20" rx="4" fill="#a9adb3" /><path d="M42 12q0-4 4-4h28q4 0 4 4v3H42z" fill="#d5d8dc" />
      <path d="M22 172q8 0 11-8h54q3 8 11 8v50q-8 0-11 8H33q-3-8-11-8z" fill="#17120f" stroke="#a98a4e" strokeWidth="2.5" />
      <path d="M61 171c3 12 18 17 18 33 0 11-8 17-17 17 7-6 6-14 0-20-1 7-9 9-5 19-9-2-15-8-15-17 0-13 17-16 19-32z" fill="#f2673a" />
      <path d="M49 224h22" stroke="#a98a4e" strokeWidth="2.5" strokeDasharray="3 2" />
    </svg>
  );
}
