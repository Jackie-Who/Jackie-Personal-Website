import type { APIRoute } from 'astro';
import { fail, json } from '@/lib/api';
import { currentGuest } from '@/lib/guest-auth';
import { saveMemory } from '@/lib/rewind-store';

export const prerender = false;

const MAX_BYTES = 4_000_000; // Vercel stops at 4.5 MB; the page shrinks photos well below this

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
