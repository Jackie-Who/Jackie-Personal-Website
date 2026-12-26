import type { APIRoute } from 'astro';
import { fail, json } from '@/lib/api';
import { isAuthenticated } from '@/lib/auth';
import { currentGuest } from '@/lib/guest-auth';
import { isLocal, isMediaKey, putMedia, readLocalMedia } from '@/lib/rewind-store';

export const prerender = false;

/**
 * Stands in for the R2 bucket while testing on this computer.
 * Does nothing when the live bucket is in use.
 */
const MIME: Record<string, string> = {
  jpg: 'image/jpeg', png: 'image/png', mp4: 'video/mp4', mov: 'video/quicktime', mp3: 'audio/mpeg', m4a: 'audio/mp4',
};

export const PUT: APIRoute = async ({ request, url, cookies }) => {
  if (!(await isAuthenticated(cookies))) return fail('Unauthorized', 401);
  const key = url.searchParams.get('key') ?? '';
  if (!isLocal || !isMediaKey(key)) return fail('Not found', 404);
  await putMedia(key, new Uint8Array(await request.arrayBuffer()), '');
  return json({ ok: true });
};

export const GET: APIRoute = async ({ request, url, cookies }) => {
  const key = url.searchParams.get('key') ?? '';
  if (!isLocal || !isMediaKey(key)) return fail('Not found', 404);
  if (!(await currentGuest(cookies)) && !(await isAuthenticated(cookies))) return fail('Unauthorized', 401);
  const file = await readLocalMedia(key).catch(() => null);
  if (!file) return fail('Not found', 404);
  const bytes = new Uint8Array(file);
  const headers: Record<string, string> = {
    'Content-Type': MIME[key.split('.').pop() ?? ''] ?? 'application/octet-stream',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, max-age=3600',
  };
  // iPhones refuse to play video or audio without range support.
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '');
  if (range && (range[1] || range[2])) {
    const size = bytes.length;
    const from = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const to = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
    return new Response(bytes.slice(from, to + 1), { status: 206, headers: { ...headers, 'Content-Range': `bytes ${from}-${to}/${size}` } });
  }
  return new Response(bytes, { headers });
};
