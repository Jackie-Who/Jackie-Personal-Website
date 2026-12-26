import type { RewindContent } from '@/components/rewind/types';
import { listMedia, readContent, type Json, type Media } from '@/lib/rewind-store';
import { placeholderClip, placeholderImage, placeholderPhotos } from './placeholders';

/**
 * The stored content names a slot wherever a file belongs:
 *   { media: 'photos', slot: 'cake', label: 'Birthday cake', want: 1 }
 * Uploads to that slot replace it; until then a labelled stand-in does.
 */
export interface Slot {
  media: 'photos' | 'image' | 'clip' | 'song';
  slot: string;
  label: string;
  want?: number;
  fallback?: string;
}

export const isSlot = (v: unknown): v is Slot =>
  typeof v === 'object' && v !== null && 'media' in v && 'slot' in v;

export async function getRewind(): Promise<RewindContent | null> {
  const [stored, media] = await Promise.all([readContent(), listMedia()]);
  return stored ? (fill(stored, media) as RewindContent) : null;
}

function fill(node: Json, media: Media[]): unknown {
  if (isSlot(node)) {
    const files = media.filter((m) => m.slot === node.slot);
    switch (node.media) {
      case 'photos':
        return files.length ? files.map((f) => ({ src: f.url, alt: node.label })) : placeholderPhotos(node.label, node.want ?? 1);
      case 'image':
        return files[0] ? { src: files[0].url, alt: node.label } : placeholderImage(node.label);
      case 'clip':
        return files[0]?.url ?? placeholderClip;
      case 'song':
        return files[0]?.url ?? node.fallback;
    }
  }
  if (Array.isArray(node)) return node.map((n) => fill(n, media));
  if (node !== null && typeof node === 'object') return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, fill(v, media)]));
  return node;
}
