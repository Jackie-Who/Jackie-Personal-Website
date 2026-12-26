import type { APIRoute } from 'astro';
import { fail, json, readJson } from '@/lib/api';
import { isAuthenticated } from '@/lib/auth';
import { addMedia, isMediaKey, moveMediaEarlier, newMediaKey, removeMedia, uploadTarget } from '@/lib/rewind-store';

export const prerender = false;

const TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'audio/mpeg': 'mp3',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
};

/**
 * POST /api/rewind/media, in two steps:
 *   { slot, contentType }    → { key, url } to PUT the file to
 *   { slot, key, filename }  → puts the uploaded file in its slot
 */
export const POST: APIRoute = async ({ request, cookies }) => {
  if (!(await isAuthenticated(cookies))) return fail('Unauthorized', 401);
  const b = await readJson(request);
  if (typeof b.slot !== 'string' || !/^[a-z0-9-]{1,40}$/.test(b.slot)) return fail('Unknown slot');
  if (typeof b.key === 'string') {
    if (!isMediaKey(b.key)) return fail('Unknown file');
    await addMedia(b.slot, b.key, typeof b.filename === 'string' ? b.filename.slice(0, 120) : 'file');
    return json({ ok: true });
  }
  const ext = typeof b.contentType === 'string' ? TYPES[b.contentType] : undefined;
  if (!ext) return fail('Use a JPG or PNG photo, an MP4 or MOV video, or an MP3 or M4A song.');
  const key = newMediaKey(b.slot, ext);
  return json({ key, url: await uploadTarget(key, b.contentType as string) });
};

/** PATCH { id }: move a file one place earlier. */
export const PATCH: APIRoute = async ({ request, cookies }) => {
  if (!(await isAuthenticated(cookies))) return fail('Unauthorized', 401);
  await moveMediaEarlier(String((await readJson(request)).id));
  return json({ ok: true });
};

export const DELETE: APIRoute = async ({ request, cookies }) => {
  if (!(await isAuthenticated(cookies))) return fail('Unauthorized', 401);
  await removeMedia(String((await readJson(request)).id));
  return json({ ok: true });
};
