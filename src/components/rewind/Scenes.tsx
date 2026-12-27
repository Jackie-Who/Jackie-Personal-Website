import { useEffect, useRef, useState } from 'react';
import { partyColors } from './confetti';
import { Shot } from './Pile';
import { monthOf, type Of } from './types';

export function Title({ slide }: { slide: Of<'title'> }) {
  return (
    <div className="rw-pad rw-center">
      <p className="rw-ask">{slide.heading}</p>
      <h2 className="rw-huge">{slide.title}</h2>
    </div>
  );
}

export function Quiet({ slide, step }: { slide: Of<'quiet'>; step: number }) {
  return (
    <div className="rw-pad rw-center rw-quiet" data-hand={slide.hand || undefined}>
      {slide.heading && <h2>{slide.heading}</h2>}
      {slide.lines.map((l, i) => <p key={i} data-on={i <= step || undefined} aria-hidden={i > step}>{l}</p>)}
    </div>
  );
}

interface PlayerProps {
  src: string;
  ref: React.RefObject<HTMLVideoElement | null>;
  open: boolean;
  active: boolean;
  /** Pauses the music while the video plays. Without it the video is silent and the music carries on. */
  onSound?: (on: boolean) => void;
}

/** Mounted before it opens, so the tap that opens it may start it with sound. */
function Player({ src, ref, open, active, onSound }: PlayerProps) {
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!active) ref.current?.pause();
  }, [active, ref]);
  useEffect(() => () => onSound?.(false), [onSound]);
  const heard = (on: boolean) => {
    setPlaying(on);
    onSound?.(on);
  };
  return (
    <div className="rw-screen" data-open={open || undefined}>
      <video ref={ref} src={src} muted={!onSound} playsInline preload="auto" onPlay={() => heard(true)} onPause={() => heard(false)} onEnded={() => heard(false)} />
      {open && (
        <button type="button" className="rw-play" data-playing={playing || undefined} aria-label={playing ? 'Pause' : 'Play'} onClick={() => (ref.current?.paused ? play(ref.current) : ref.current?.pause())}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z" /></svg>
        </button>
      )}
    </div>
  );
}
// If the phone refuses, the play button simply stays up.
const play = (v: HTMLVideoElement | null) => v?.play().catch(() => {});

interface RevealProps {
  slide: Of<'reveal'>;
  active: boolean;
  onSound: (on: boolean) => void;
  onNext: () => void;
}

/** A question, then a video. */
export function Reveal({ slide, active, onSound, onNext }: RevealProps) {
  const video = useRef<HTMLVideoElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <div className="rw-pad rw-reveal" data-open={open || undefined}>
      <div>
        <p className="rw-ask">{slide.heading}</p>
        <h2 className="rw-huge">{slide.title}</h2>
      </div>
      <Player ref={video} src={slide.clip} open={open} active={active} onSound={onSound} />
      {open ? (
        <button type="button" className="rw-btn" onClick={onNext}>Keep going</button>
      ) : (
        <button
          type="button"
          className="rw-btn rw-prompt"
          onClick={() => {
            setOpen(true);
            play(video.current);
          }}
        >
          {slide.prompt}
        </button>
      )}
    </div>
  );
}

interface MonthProps {
  slide: Of<'month'>;
  visited: number[];
  onOpen: (day: number) => void;
  onNext: () => void;
}

/** A month to explore. The flight day waits until the others are ticked. */
export function Month({ slide, visited, onOpen, onNext }: MonthProps) {
  const [y, m] = slide.date.split('-').map(Number);
  const blanks = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const ready = slide.stops.every((s) => s.last || visited.includes(s.day));
  const [early, setEarly] = useState(false);
  return (
    <div className="rw-pad rw-monthly">
      <div>
        <h2>{slide.title}</h2>
        <p className="rw-line" role="status">{ready ? slide.ready : early ? slide.early : slide.line}</p>
      </div>
      <div className="rw-sheet">
        <div className="rw-binding" aria-hidden="true">{Array.from({ length: 7 }, (_, i) => <i key={i} />)}</div>
        <h3>{monthOf(slide.date)}</h3>
        <div className="rw-grid">
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <b key={i} aria-hidden="true">{d}</b>)}
          {Array.from({ length: blanks }, (_, i) => <span key={`b${i}`} />)}
          {Array.from({ length: days }, (_, i) => {
            const stop = slide.stops.find((s) => s.day === i + 1);
            if (!stop) return <span key={i} aria-hidden="true">{i + 1}</span>;
            const seen = visited.includes(stop.day);
            const waiting = stop.last && !ready;
            return (
              <button key={i} type="button" data-seen={seen || undefined} data-waiting={waiting || undefined} aria-label={`${monthOf(slide.date)} ${stop.day}: ${stop.name}${seen ? ', seen' : ''}`} onClick={() => (waiting ? setEarly(true) : stop.last ? onNext() : onOpen(stop.day))}>
                {stop.day}
                {stop.last && <Plane className="rw-tiny-plane" />}
                <svg viewBox="0 0 44 44" aria-hidden="true">
                  <path className="rw-ring" pathLength="1" d="M31 6C18 1 4 9 4 23s13 18 23 15 15-17 8-26S15 3 9 11" />
                  {seen && <path className="rw-tick" pathLength="1" d="M10 24l9 10L38 6" />}
                </svg>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Plane({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 120 60" aria-hidden="true">
      <path d="M8 34 2 12h10l12 16h30L38 2h12l30 26h22q14 0 14 6t-14 6H80L50 58H38l16-18H18q-8 0-10-6z" fill="#fff" stroke="#17135e" strokeWidth="3" strokeLinejoin="round" />
      <path d="M96 30h8" stroke="#ff6b1a" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

/** A departures board. The status flips and the plane takes off. */
export function Flight({ slide, step }: { slide: Of<'flight'>; step: number }) {
  return (
    <div className="rw-pad rw-center rw-flight" data-off={step > 0 || undefined}>
      <div>
        <p className="rw-ask">{slide.heading}</p>
        <h2 className="rw-huge">{slide.title}</h2>
      </div>
      <dl className="rw-board">
        {slide.rows.map((r) => {
          const text = step > 0 && r.then ? r.then : r.text;
          return (
            <div key={r.label}>
              <dt>{r.label}</dt>
              <dd aria-label={text}>
                {Array.from({ length: 9 }, (_, i) => (
                  <span key={`${i}${text[i] ?? ''}`} aria-hidden="true" style={{ '--i': i } as React.CSSProperties}>{text[i] ?? ''}</span>
                ))}
              </dd>
            </div>
          );
        })}
      </dl>
      <div className="rw-runway">{slide.plane && <Plane className="rw-plane" />}</div>
    </div>
  );
}

/** iPhone-style: hold the icon until it shakes, tap the ×, confirm. */
export function Uninstall({ slide, onNext }: { slide: Of<'uninstall'>; onNext: () => void }) {
  const [stage, setStage] = useState<'idle' | 'shaking' | 'asking' | 'gone'>('idle');
  const hold = useRef(0);
  const touched = useRef(false);
  const cancel = () => window.clearTimeout(hold.current);

  useEffect(() => cancel, []);
  useEffect(() => {
    if (stage !== 'gone') return;
    const id = window.setTimeout(onNext, 1100);
    return () => window.clearTimeout(id);
  }, [stage, onNext]);

  return (
    <div className="rw-phone" data-stage={stage}>
      <div className="rw-app">
        <button
          type="button"
          className="rw-app-icon"
          aria-label={`${slide.name}. ${slide.hint}`}
          onPointerDown={() => {
            cancel();
            touched.current = true;
            if (stage === 'idle') hold.current = window.setTimeout(() => setStage('shaking'), 550);
          }}
          onPointerUp={cancel}
          onPointerLeave={cancel}
          onPointerCancel={cancel}
          onClick={() => {
            // No touch came before this, so holding can't work here.
            if (!touched.current && stage === 'idle') setStage('shaking');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && stage === 'idle') setStage('shaking');
          }}
        >
          <img src={slide.icon.src} alt="" draggable={false} />
        </button>
        {(stage === 'shaking' || stage === 'asking') && (
          <button type="button" className="rw-app-x" aria-label={`Delete ${slide.name}`} onClick={() => setStage('asking')}>
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 6l8 8M14 6l-8 8" /></svg>
          </button>
        )}
        <span className="rw-app-name">{slide.name}</span>
      </div>
      <p className="rw-app-hint">{stage === 'idle' ? slide.hint : ' '}</p>
      {stage === 'asking' && (
        <div className="rw-alert-back">
          <div className="rw-alert" role="alertdialog" aria-labelledby="rw-alert-t" aria-describedby="rw-alert-d">
            <p id="rw-alert-t"><strong>Delete “{slide.name}”?</strong></p>
            <p id="rw-alert-d">{slide.confirm}</p>
            <div>
              <button type="button" onClick={() => setStage('shaking')}>Cancel</button>
              <button type="button" onClick={() => setStage('gone')}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const ENOUGH = 4;

/** Tap the sky to launch some, then watch the real ones. */
export function Fireworks({ slide, active, still, onNext }: { slide: Of<'fireworks'>; active: boolean; still: boolean; onNext: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [open, setOpen] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const launch = useRef<(x: number, y: number) => void>(() => {});
  const [shots, setShots] = useState(0);

  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx || !active) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let w = 0;
    let h = 0;
    const size = () => {
      w = c.clientWidth;
      h = c.clientHeight;
      c.width = w * dpr;
      c.height = h * dpr;
      ctx.scale(dpr, dpr);
    };
    size();
    window.addEventListener('resize', size);

    const colors = partyColors(c);
    let rockets: { x: number; y: number; to: number; color: string }[] = [];
    let sparks: { x: number; y: number; vx: number; vy: number; life: number; color: string }[] = [];
    launch.current = (x, y) => rockets.push({ x, y: h, to: y, color: colors[Math.floor(Math.random() * colors.length)] });
    const first = window.setTimeout(() => launch.current(w * 0.5, h * 0.42), 700);

    let raf = 0;
    let prev = performance.now();
    const tick = (now: number) => {
      const k = Math.min(40, now - prev) / 16.7;
      prev = now;
      // Fading the last frame, not clearing it, leaves the trails.
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = `rgba(0, 0, 0, ${1 - 0.84 ** k})`;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      rockets = rockets.filter((r) => {
        r.y -= Math.max(5, (r.y - r.to) * 0.075) * k;
        ctx.fillStyle = r.color;
        ctx.fillRect(r.x - 1.5, r.y, 3, 12);
        if (r.y > r.to) return true;
        const n = still ? 24 : 76;
        const power = 2.6 + Math.random() * 2;
        for (let i = 0; i < n; i += 1) {
          const a = (i / n) * Math.PI * 2;
          const v = power * (0.45 + Math.random() * 0.75);
          sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, color: i % 4 ? r.color : '#ffffff' });
        }
        return false;
      });
      sparks = sparks.filter((s) => {
        s.vx *= 0.975 ** k;
        s.vy = s.vy * 0.975 ** k + 0.045 * k;
        s.x += s.vx * k;
        s.y += s.vy * k;
        s.life -= 0.0125 * k;
        if (s.life <= 0) return false;
        ctx.globalAlpha = s.life;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        return true;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(first);
      window.removeEventListener('resize', size);
    };
  }, [active, still]);

  const done = shots >= ENOUGH;
  return (
    <div
      className="rw-sky"
      onPointerDown={(e) => {
        if (open || !e.isPrimary || (e.target as Element).closest('button')) return;
        const b = e.currentTarget.getBoundingClientRect();
        launch.current(e.clientX - b.left, e.clientY - b.top);
        setShots((n) => n + 1);
      }}
    >
      <svg className="rw-shore" viewBox="0 0 400 90" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 90V52l40-20 34 14 46-34 52 36 40-16 58 22 44-32 46 26 40-12v54z" />
      </svg>
      <canvas ref={canvas} aria-hidden="true" />
      <div className="rw-pad">
        <p className="rw-ask">{slide.heading}</p>
        <h2>{slide.title}</h2>
        {!done && <p className="rw-line">{slide.hint}</p>}
        {/* Silent, because an iPhone can stop the music when a video with sound plays. */}
        <Player ref={video} src={slide.clip} open={open} active={active} />
        {open ? (
          <button type="button" className="rw-btn" onClick={onNext}>Keep going</button>
        ) : (
          done && (
            <button
              type="button"
              className="rw-btn"
              onClick={() => {
                setOpen(true);
                play(video.current);
              }}
            >
              {slide.prompt}
            </button>
          )
        )}
      </div>
    </div>
  );
}

const SHOOT_TILTS = [-5, 4, -2, 7, -7, 3, -4, 6];

/** Every tap fires the flash and drops another print. */
export function Shoot({ slide, step }: { slide: Of<'shoot'>; step: number }) {
  return (
    <div className="rw-pad rw-shoot">
      <p className="rw-ask">{slide.heading}</p>
      <h2>{slide.title}</h2>
      <div className="rw-media">
        <div className="rw-pile">
          {slide.photos.slice(0, step + 1).map((p, i) => (
            <span key={i} className="rw-print" style={{ rotate: `${SHOOT_TILTS[i % SHOOT_TILTS.length]}deg` }}><Shot photo={p} /></span>
          ))}
        </div>
      </div>
      <p className="rw-line">{step < slide.photos.length - 1 ? slide.hint : ' '}</p>
      <div key={step} className="rw-flash" aria-hidden="true" />
    </div>
  );
}

/** Arches of fairy lights, always walking forward. */
export function Tunnel({ slide, active, still }: { slide: Of<'tunnel'>; active: boolean; still: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx || !active) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const colors = partyColors(c);
    const ARCHES = 18;
    const BULBS = 34;
    let raf = 0;
    const draw = (now: number) => {
      const w = c.clientWidth;
      const h = c.clientHeight;
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const travel = still ? 0.4 : now / 1500;
      const eye = h * 0.6; // where the tunnel vanishes
      const half = Math.min(w * 0.62, 420);
      for (let a = ARCHES - 1; a >= 0; a -= 1) {
        const depth = a + 1 - (travel % 1);
        const s = 1.9 / (depth + 0.5);
        const id = a + Math.floor(travel);
        const rx = half * s;
        const wall = h * 0.13 * s;
        const floor = eye + h * 0.17 * s;
        const spring = floor - wall;
        const color = colors[id % colors.length];
        const near = Math.min(1, depth * 1.4) * Math.min(1, (ARCHES - depth) / 4);
        // Light spilling on the ground.
        ctx.globalAlpha = near * 0.22;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(w / 2, floor, rx, h * 0.018 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        // The arch: a soft band under a string of bulbs.
        ctx.globalAlpha = near * 0.4;
        ctx.strokeStyle = color;
        ctx.lineWidth = 15 * s;
        ctx.beginPath();
        ctx.moveTo(w / 2 - rx, floor);
        ctx.lineTo(w / 2 - rx, spring);
        ctx.arc(w / 2, spring, rx, Math.PI, 0);
        ctx.lineTo(w / 2 + rx, floor);
        ctx.stroke();
        ctx.globalAlpha = near;
        ctx.fillStyle = '#ffffff';
        const curve = Math.PI * rx;
        for (let b = 0; b <= BULBS; b += 1) {
          const along = (b / BULBS) * (curve + wall * 2);
          let x: number;
          let y: number;
          if (along < wall) [x, y] = [w / 2 - rx, floor - along];
          else if (along > wall + curve) [x, y] = [w / 2 + rx, spring + (along - wall - curve)];
          else {
            const t = (along - wall) / rx;
            [x, y] = [w / 2 - Math.cos(t) * rx, spring - Math.sin(t) * rx];
          }
          ctx.beginPath();
          ctx.arc(x, y, Math.max(0.6, 3.4 * s), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      if (!still) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [active, still]);
  return (
    <div className="rw-tunnel">
      <canvas ref={canvas} aria-hidden="true" />
      <div className="rw-pad">
        <p className="rw-ask">{slide.heading}</p>
        <h2>{slide.title}</h2>
      </div>
    </div>
  );
}

/** Counts up to the total. Leaving sends it racing on, faster and faster. */
export function Count({ slide, still, racing }: { slide: Of<'count'>; still: boolean; racing: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [off, setOff] = useState(false);
  if (racing && !off) setOff(true); // stays off while the slide wipes away
  const text = slide.value.toLocaleString('en');

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (still) {
      el.textContent = text;
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const s = (now - t0) / 1000;
      const n = off ? slide.value + 60 * s + 4500 * s ** 3 : slide.value * (1 - (1 - Math.min(1, s / 1.6)) ** 4);
      el.textContent = Math.round(n).toLocaleString('en');
      if (off || s < 1.6) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [off, still, slide.value, text]);

  return (
    <div className="rw-pad rw-center rw-count" data-off={off || undefined}>
      <p className="rw-number" style={{ '--chars': text.length } as React.CSSProperties}>
        <span ref={ref} aria-hidden="true">{text}</span>
        <span className="rw-sr">{text}</span>
      </p>
      <p key={off ? 1 : 0} className="rw-say">{off ? slide.more : slide.line}</p>
      <p className="rw-tiny">{off ? ' ' : slide.small}</p>
    </div>
  );
}
