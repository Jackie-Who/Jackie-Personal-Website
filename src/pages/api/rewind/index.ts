import type { APIRoute } from 'astro';
import { fail, json, readJson } from '@/lib/api';
import { isAuthenticated } from '@/lib/auth';
import { editContent, isLocal, listAccounts, listMedia, readContent } from '@/lib/rewind-store';

export const prerender = false;

/** GET /api/rewind: everything the admin page shows. */
export const GET: APIRoute = async ({ cookies }) => {
  if (!(await isAuthenticated(cookies))) return fail('Unauthorized', 401);
  const [content, media, accounts] = await Promise.all([readContent(), listMedia(), listAccounts()]);
  return json({ content, media, accounts, local: isLocal });
};

/** PATCH /api/rewind with { edits: [{ path, value }] }: change text or numbers. */
export const PATCH: APIRoute = async ({ request, cookies }) => {
  if (!(await isAuthenticated(cookies))) return fail('Unauthorized', 401);
  const { edits } = await readJson(request);
  const valid =
    Array.isArray(edits) &&
    edits.every(
      (e) =>
        Array.isArray(e?.path) &&
        e.path.length > 0 &&
        e.path.every((k: unknown) => typeof k === 'string' || typeof k === 'number') &&
        (typeof e.value === 'string' || Number.isFinite(e.value)),
    );
  if (!valid) return fail('Nothing to save');
  try {
    await editContent(edits);
    return json({ ok: true });
  } catch (e) {
    return fail(e instanceof Error ? e.message : 'Could not save');
  }
};
