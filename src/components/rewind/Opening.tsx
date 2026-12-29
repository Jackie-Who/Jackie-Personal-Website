import { useEffect, useState } from 'react';
import Clock from './Clock';
import { START_MINUTES, TYPE_MS, type Of } from './types';

interface CoverProps {
  slide: Of<'cover'>;
  saved: number;
  onStart: (at: number) => void;
  /** Set once there is a photo from the end to come back to. */
  onMemory?: () => void;
}

export function Cover({ slide, saved, onStart, onMemory }: CoverProps) {
  return (
    <div className="rw-pad rw-cover">
      <div className="rw-cover-clock"><Clock minutesLeft={START_MINUTES} /></div>
      <h1>{slide.title}</h1>
      <p className="rw-line">{slide.line}</p>
      <p className="rw-volume">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 9v6h4l5 4V5L8 9z" />
          <path className="rw-stroke" d="M16 9a4.5 4.5 0 010 6" />
          <path className="rw-stroke" d="M18.5 6.5a8 8 0 010 11" />
        </svg>
        Best with the volume up
      </p>
      <div className="rw-actions">
        <button type="button" className="rw-btn" onClick={() => onStart(1)}>{saved > 1 ? 'Start over' : 'Tap to start'}</button>
        {saved > 1 && <button type="button" className="rw-btn rw-btn-quiet" onClick={() => onStart(saved)}>Pick up where you were</button>}
        {onMemory && <button type="button" className="rw-btn rw-btn-quiet" onClick={onMemory}>See our photo</button>}
      </div>
    </div>
  );
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const SPIN_MS = 4300;
/** 12:01, when the year's first message was sent, twelve hours back. */
const FIRST_MINUTES = 719;

/** The whole year runs backwards and stops at 12:01 on January 1. */
export function TimeRewind({ slide, year, still, onDone }: { slide: Of<'rewind'>; year: number; still: boolean; onDone: () => void }) {
  const [left, setLeft] = useState(still ? FIRST_MINUTES : START_MINUTES);
  const landed = left >= FIRST_MINUTES;

  useEffect(() => {
    if (still) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / SPIN_MS);
      const eased = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      setLeft(t < 1 ? START_MINUTES + (FIRST_MINUTES - START_MINUTES) * eased : FIRST_MINUTES);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [still]);

  useEffect(() => {
    if (!landed) return;
    const id = window.setTimeout(onDone, slide.line ? 4200 : 1300);
    return () => window.clearTimeout(id);
  }, [landed, onDone, slide.line]);

  const month = MONTHS[Math.max(0, Math.min(11, Math.floor((720 - left) / 60)))];
  return (
    <div className="rw-pad rw-center rw-spin">
      <Clock minutesLeft={left} live />
      <div>
        <h2>{landed ? '12:01 AM' : month}</h2>
        <p className="rw-say">{landed ? `January 1st, ${year}` : year}</p>
        {slide.line && <p className="rw-lead" data-on={landed || undefined} aria-hidden={!landed}>{slide.line}</p>}
      </div>
    </div>
  );
}

/** A Discord conversation that types itself out. Taps hurry it along. */
export function Dm({ slide, step }: { slide: Of<'dm'>; step: number }) {
  const { messages } = slide;
  const next = messages[step];
  return (
    <div className="rw-dm">
      <div className="rw-dm-head">
        <img src={slide.yourAvatar.src} alt="" draggable={false} />
        <strong>{slide.you}</strong>
      </div>
      <ol>
        {messages.slice(0, step).map((m, i) => {
          const starts = m.from !== messages[i - 1]?.from;
          const avatar = m.from === 'me' ? slide.myAvatar : slide.yourAvatar;
          return (
            <li key={i} data-from={m.from} data-starts={starts || undefined}>
              {starts && (
                <>
                  <img className="rw-dm-avatar" src={avatar.src} alt="" draggable={false} />
                  <p className="rw-dm-meta">
                    <strong>{m.from === 'me' ? slide.me : slide.you}</strong>
                    <span className="rw-dm-badge">
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21 2.6 11.4A5.8 5.8 0 0 1 12 5a5.8 5.8 0 0 1 9.4 6.4z" fill="#8fe3ff" /><path d="m12 21-4.4-9.4L12 5l4.4 6.6z" fill="#d6f5ff" /></svg>
                      {slide.badge}
                    </span>
                    <time>{m.time}</time>
                  </p>
                </>
              )}
              <p className="rw-dm-text">
                {m.text}
                {m.emoji && <img src={slide.emoji.src} alt={slide.emoji.alt} draggable={false} />}
              </p>
            </li>
          );
        })}
      </ol>
      {step > messages.length && <p className="rw-dm-outro">{slide.outro}</p>}
      <div className="rw-dm-box" aria-hidden="true">
        {next?.from === 'me' ? <Typed key={step} text={next.text} /> : <span className="rw-dm-ghost">Message @{slide.you}</span>}
      </div>
      <p className="rw-dm-typing" aria-hidden="true" data-on={next?.from === 'you' || undefined}>
        <i /><i /><i /><span><strong>{slide.you}</strong> is typing…</span>
      </p>
    </div>
  );
}

function Typed({ text }: { text: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setN((v) => v + 1), TYPE_MS);
    return () => window.clearInterval(id);
  }, []);
  return <span className="rw-dm-typed">{text.slice(0, n)}</span>;
}
