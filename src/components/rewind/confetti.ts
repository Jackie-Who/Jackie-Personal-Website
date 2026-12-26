/** The theme's colours, for anything drawn on a canvas. */
export const partyColors = (el: Element) => getComputedStyle(el).getPropertyValue('--party').trim().split(/\s+/);

/** Two side cannons of paper confetti over `host`. Cleans up after itself. */
export function confetti(host: HTMLElement, count = 130): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'rw-confetti';
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas.remove();
  const w = host.clientWidth;
  const h = host.clientHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.scale(dpr, dpr);

  const colors = partyColors(host);
  const reach = Math.min(1.5, Math.max(1, w / 420));
  const bits = Array.from({ length: count }, (_, i) => ({
    x: i % 2 ? 0 : w,
    y: h * 0.62,
    vx: (i % 2 ? 1 : -1) * (2 + Math.random() * 7) * reach,
    vy: -7 - Math.random() * 11,
    a: Math.random() * 6,
    spin: Math.random() * 0.3 - 0.15,
    size: 6 + Math.random() * 9,
    shape: i % 3,
    color: colors[i % colors.length],
  }));

  const t0 = performance.now();
  let prev = t0;
  const tick = (now: number) => {
    const k = Math.min(40, now - prev) / 16.7;
    prev = now;
    ctx.clearRect(0, 0, w, h);
    for (const b of bits) {
      b.vy = Math.min(b.vy + 0.24 * k, 4.4);
      b.vx *= 0.985 ** k;
      b.x += b.vx * k;
      b.y += b.vy * k;
      b.a += b.spin * k;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.a);
      ctx.scale(1, Math.cos(b.a * 2.2));
      ctx.fillStyle = b.color;
      ctx.beginPath();
      if (b.shape === 0) ctx.rect(-b.size / 2, -b.size / 3, b.size, b.size * 0.66);
      else if (b.shape === 1) ctx.arc(0, 0, b.size / 2.3, 0, Math.PI * 2);
      else {
        ctx.moveTo(-b.size / 2, b.size / 2);
        ctx.lineTo(b.size / 2, b.size / 2);
        ctx.lineTo(0, -b.size / 2);
      }
      ctx.fill();
      ctx.restore();
    }
    if (canvas.isConnected && now - t0 < 6000 && bits.some((b) => b.y < h + 20)) requestAnimationFrame(tick);
    else canvas.remove();
  };
  requestAnimationFrame(tick);
}
