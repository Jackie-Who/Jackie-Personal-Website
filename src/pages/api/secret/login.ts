import type { APIRoute } from 'astro';
import { fail, json, readJson } from '@/lib/api';
import { forgetFailures, isLockedOut, recordFailure, signingKey, startGuestSession } from '@/lib/guest-auth';
import { checkAccount } from '@/lib/rewind-store';

export const prerender = false;

/** POST /api/secret/login with { username, password }. */
export const POST: APIRoute = async ({ request, cookies, clientAddress }) => {
  const body = await readJson(request);
  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!username || !password) return fail('Username and password are required');

  try {
    signingKey();
    if (await isLockedOut(clientAddress, username)) return fail('Too many tries. Wait 10 minutes, then try again.', 429);
    const account = await checkAccount(username, password);
    if (!account) {
      await recordFailure(clientAddress, username);
      return fail('Incorrect username or password', 401);
    }
    await forgetFailures(clientAddress, username);
    await startGuestSession(cookies, account);
    return json({ ok: true });
  } catch (err) {
    console.error('[secret/login]', err);
    return fail('Sign-in is not set up yet.', 500);
  }
};
