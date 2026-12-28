import type { APIRoute } from 'astro';
import { fail, json } from '@/lib/api';
import { currentGuest } from '@/lib/guest-auth';
import { latestMemoryFile, saveMemory } from '@/lib/rewind-store';

export const prerender = false;

const MAX_BYTES = 4_000_000; // Vercel stops at 4.5 MB; the page shrinks photos well below this

/**
 * GET /api/secret/memory: the signed-in account's newest photo, as a
 * download. It comes from this site rather than the storage bucket
 * because browsers only save files straight from the page's own site.
 */
export const GET: APIRoute = async ({ cookies }) => {
  const guest = await currentGuest(cookies);
  if (!guest) return fail('Unauthorized', 401);
  try {
    const photo = await latestMemoryFile(guest.id);
    if (!photo) return fail('Not found', 404);
    return new Response(photo, {
      headers: {
        'Content-Type': 'image/jpeg',
        'Content-Disposition': 'attachment; filename="our-photo.jpg"',
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (e) {
    console.error('[secret/memory]', e);
    return fail('The photo didn’t load. Try again.', 500);
  }
};

/** POST /api/secret/memory with a JPEG body: save it to the signed-in account. */
export const POST: APIRoute = async ({ request, cookies }) => {
  const guest = await currentGuest(cookies);
  if (!guest) return fail('You were signed out. Sign in again, then retake it.', 401);
  if (request.headers.get('content-type') !== 'image/jpeg') return fail('Expected a photo', 415);
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BYTES) return fail('That photo is too large', 413);
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length > MAX_BYTES) return fail('That photo is too large', 413);
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return fail('Expected a photo', 415);
  try {
    return json(await saveMemory(guest.id, bytes), 201);
  } catch (e) {
    console.error('[secret/memory]', e);
    return fail('The photo didn’t save. Try again.', 500);
  }
};
