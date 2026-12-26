import { useEffect, useRef, useState } from 'react';
import { confetti } from './confetti';
import Pile from './Pile';
import { dayOf, monthOf, type Of, type Wrap } from './types';

interface Props {
  slide: Of<'gift'>;
  active: boolean;
  hint: boolean;
  me: string;
  onNext: () => void;
}

/** Paper, pattern, ribbon. */
const wrapColors = (el: Element | null) => (el ? getComputedStyle(el).getPropertyValue('--wrap').trim().split(/\s+/) : []);

/** A present. Dragging rips the paper off in strips; enough rips and it bursts. */
export default function Gift({ slide, active, hint, me, onNext }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [open, setOpen] = useState(false);
  const last = useRef<[number, number] | null>(null);
  const ripped = useRef(0);
  const colors = () => wrapColors(root.current);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c || open) return;
    const paint = () => {
      ripped.current = 0;
      paintWrap(c, slide.wrap);
    };
    paint();
    // Rotating the phone changes the box, so wrap it again.
    window.addEventListener('resize', paint);
    return () => window.removeEventListener('resize', paint);
  }, [slide.wrap, open]);

  const burst = () => {
    if (open || !root.current) return;
    setOpen(true);
    const w = root.current.clientWidth;
    const h = root.current.clientHeight;
    for (let i = 0; i < 24; i += 1) scrap(root.current, w * (0.12 + Math.random() * 0.76), h * (0.15 + Math.random() * 0.6), colors());
    confetti(root.current, 70);
  };

  const at = (e: React.PointerEvent): [number, number] => {
    const b = canvasRef.current!.getBoundingClientRect();
    return [e.clientX - b.left, e.clientY - b.top];
  };
  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!e.isPrimary || open) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    last.current = at(e);
    tearHole(e.currentTarget, ...last.current, 38);
    ripped.current += 40;
  };
  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const from = last.current;
    if (!from || open) return;
    const to = at(e);
    const dist = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const n = Math.max(1, Math.round(dist / 16));
    for (let i = 1; i <= n; i += 1) {
      tearHole(e.currentTarget, from[0] + ((to[0] - from[0]) * i) / n, from[1] + ((to[1] - from[1]) * i) / n, 35);
    }
    if (root.current && Math.random() < 0.3) {
      const r = root.current.getBoundingClientRect();
      scrap(root.current, e.clientX - r.left, e.clientY - r.top, colors());
    }
    last.current = to;
    ripped.current += dist;
    if (ripped.current > e.currentTarget.clientWidth * 2.4) burst();
  };
  const onUp = () => {
    last.current = null;
  };

  return (
    <div ref={root} className="rw-gift" data-open={open || undefined}>
      <div className="rw-inside" aria-hidden={!open} inert={!open}>
        <div className="rw-media"><Pile photos={slide.photos} /></div>
        <div className="rw-story">
          <h2>{slide.title}</h2>
          {slide.story && <p>{slide.story}</p>}
        </div>
      </div>
      <canvas
        ref={canvasRef}
        className="rw-wrap"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        aria-hidden="true"
      />
      <div className="rw-tag" aria-hidden={open}>
        <strong>{monthOf(slide.date)} {dayOf(slide.date)}</strong>
        <span>To you, from {me}</span>
      </div>
      <div className="rw-gift-foot">
        {open ? (
          <button type="button" className="rw-btn" onClick={onNext}>Keep going</button>
        ) : (
          <>
            {hint && <span>Rip the paper off</span>}
            {/* For keyboards and screen readers; hidden until focused. */}
            <button type="button" className="rw-btn rw-focus-only" onClick={burst} tabIndex={active ? 0 : -1}>Unwrap it</button>
          </>
        )}
      </div>
    </div>
  );
}

function paintWrap(c: HTMLCanvasElement, wrap: Wrap) {
  const ctx = c.getContext('2d');
  if (!ctx) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = c.clientWidth;
  const h = c.clientHeight;
  c.width = w * dpr;
  c.height = h * dpr;
  ctx.scale(dpr, dpr);
  const [paper, pattern, ribbon] = wrapColors(c);
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = pattern;

  if (wrap === 'dots') {
    for (let row = 0; row * 34 < h + 34; row += 1) {
      for (let x = (row % 2) * 17; x < w + 20; x += 34) {
        ctx.beginPath();
        ctx.arc(x, row * 34, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (wrap === 'stripes') {
    for (let x = -h; x < w; x += 46) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 21, 0);
      ctx.lineTo(x + 21 + h, h);
      ctx.lineTo(x + h, h);
      ctx.fill();
    }
  } else if (wrap === 'checks') {
    ctx.globalAlpha = 0.6;
    for (let x = 0; x < w; x += 48) ctx.fillRect(x, 0, 22, h);
    for (let y = 0; y < h; y += 48) ctx.fillRect(0, y, w, 22);
    ctx.globalAlpha = 1;
  } else {
    for (let i = 0; i < 100; i += 1) {
      ctx.save();
      ctx.translate((i * 73) % w, (i * 131) % h);
      ctx.rotate(i);
      ctx.fillStyle = [pattern, ribbon, '#FFFFFF'][i % 3];
      ctx.beginPath();
      if (i % 2) ctx.rect(-7, -3, 15, 6);
      else ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  const bx = w * 0.64;
  const by = h * 0.27;
  ctx.fillStyle = ribbon;
  ctx.fillRect(bx - 16, 0, 32, h);
  ctx.fillRect(0, by - 16, w, 32);
  ctx.strokeStyle = 'rgba(23, 19, 94, 0.16)';
  ctx.lineWidth = 3;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.bezierCurveTo(bx + s * 32, by - 86, bx + s * 112, by - 56, bx + s * 70, by - 6);
    ctx.quadraticCurveTo(bx + s * 36, by + 22, bx, by);
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(bx, by, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

/** Erases a ragged patch of paper. */
function tearHole(c: HTMLCanvasElement, x: number, y: number, r: number) {
  const ctx = c.getContext('2d');
  if (!ctx) return;
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  for (let i = 0; i < 13; i += 1) {
    const a = (i / 13) * Math.PI * 2;
    const d = r * (0.68 + Math.random() * 0.5);
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
}

function scrap(host: HTMLElement, x: number, y: number, colors: string[]) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const el = document.createElement('i');
  el.className = 'rw-scrap';
  const size = 20 + Math.random() * 24;
  el.style.cssText = `left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size * 0.9}px;background:${colors[[0, 0, 1, 2][Math.floor(Math.random() * 4)]]}`;
  host.append(el);
  el.animate(
    [{ transform: 'none' }, { transform: `translate(${Math.random() * 160 - 80}px, ${host.clientHeight}px) rotate(${Math.random() * 700 - 350}deg)` }],
    { duration: 900 + Math.random() * 600, easing: 'cubic-bezier(0.3, -0.3, 0.8, 0.7)' },
  ).onfinish = () => el.remove();
}
