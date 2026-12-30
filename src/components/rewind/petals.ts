/** Shakes a shower of blossom petals loose. They outlive the page they fall from. */
export function petals(host: HTMLElement, count = 26): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const w = host.clientWidth;
  const h = host.clientHeight;
  const middle = w / 2;
  const reach = Math.min(w, 520);
  for (let i = 0; i < count; i += 1) {
    const el = document.createElement('i');
    el.className = 'rw-loose';
    el.setAttribute('aria-hidden', 'true');
    el.style.left = `${middle + (Math.random() - 0.5) * reach * 0.92}px`;
    el.style.scale = String(0.7 + Math.random() * 0.6);
    host.append(el);
    const way = Math.random() < 0.5 ? -1 : 1;
    const fall = h * (0.55 + Math.random() * 0.5);
    const at = (k: number, sway: number, turn: number, opacity: number) => ({ transform: `translate(${way * sway}px, ${fall * k}px) rotate(${way * turn}deg)`, opacity });
    const turn = Math.random() * 180;
    el.animate([at(0, 0, turn, 0), { ...at(0.08, 8, turn + 40, 1), offset: 0.08 }, at(0.4, 46, turn + 130, 1), at(0.7, -12, turn + 210, 1), at(1, 38, turn + 320, 0)], {
      duration: 2300 + Math.random() * 1500,
      delay: i * 40,
      easing: 'linear',
      fill: 'both',
    }).onfinish = () => el.remove();
  }
}
