import type { APIRoute } from 'astro';
import { fail, json, readJson } from '@/lib/api';
import { isAuthenticated } from '@/lib/auth';
import { addAccount, removeAccount } from '@/lib/rewind-store';

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies }) => {
  if (!(await isAuthenticated(cookies))) return fail('Unauthorized', 401);
  const b = await readJson(request);
  const username = typeof b.username === 'string' ? b.username.trim() : '';
  const password = typeof b.password === 'string' ? b.password : '';
  if (!username || username.length > 40) return fail('Enter a username');
  // bcrypt only reads the first 72 bytes.
  if (password.length < 6 || new TextEncoder().encode(password).length > 72) return fail('Use a password of 6 to 72 characters');
  try {
    await addAccount(username, password);
    return json({ ok: true }, 201);
  } catch (e) {
    return fail(e instanceof Error ? e.message : 'Could not add the account');
  }
};

export const DELETE: APIRoute = async ({ request, cookies }) => {
  if (!(await isAuthenticated(cookies))) return fail('Unauthorized', 401);
  await removeAccount(String((await readJson(request)).id));
  return json({ ok: true });
};
