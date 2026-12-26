import type { Photo } from '@/components/rewind/types';

/** Labelled stand-ins for anything not uploaded yet. */

const PAPERS = [['#d9d0f5', '#4a4070'], ['#fbd3de', '#4a4070'], ['#cfe8d8', '#4a4070'], ['#fdeec2', '#4a4070'], ['#cfe3f5', '#4a4070']];
const esc = (s: string) => s.replace(/[<&>"]/g, (c) => `&#${c.charCodeAt(0)};`);

function wrap(text: string, max: number): string[] {
  const lines: string[] = [''];
  for (const word of text.split(' ')) {
    const last = lines[lines.length - 1];
    if (last && last.length + word.length + 1 > max) lines.push(word);
    else lines[lines.length - 1] = last ? `${last} ${word}` : word;
  }
  return lines;
}

function draw(label: string, foot: string, i: number, w: number, h: number): Photo {
  const [bg, ink] = PAPERS[i % PAPERS.length];
  const lines = wrap(label, 13);
  const top = h / 2 - (lines.length - 1) * 38;
  const text = lines.map((l, n) => `<text x="${w / 2}" y="${top + n * 76}" font-size="66">${esc(l)}</text>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${bg}"/><rect x="28" y="28" width="${w - 56}" height="${h - 56}" fill="none" stroke="${ink}" stroke-width="5" stroke-dasharray="20 16"/><g fill="${ink}" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="700">${text}<text x="${w / 2}" y="${h - 72}" font-size="38">${esc(foot)}</text></g></svg>`;
  return { src: `data:image/svg+xml,${encodeURIComponent(svg)}`, alt: `Placeholder: ${label}` };
}

export const placeholderPhotos = (label: string, n: number): Photo[] =>
  Array.from({ length: n }, (_, i) => draw(label, n > 1 ? `Photo ${i + 1} of ${n}` : 'Photo', i, 600, 750));
export const placeholderImage = (label: string): Photo => draw(label, '', label.length, 600, 600);
export const placeholderClip = '/rewind/placeholder-clip-1.mp4';
