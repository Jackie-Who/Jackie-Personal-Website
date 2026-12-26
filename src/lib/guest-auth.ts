import { createHash } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import type { AstroCookies } from 'astro';
import { addFailure, clearFailures, failuresFor, getAccount, type Account } from './rewind-store';

/**
 * Sign-in for /secret.
 *
 * Deliberately separate from the admin auth in auth.ts: its own
 * accounts, cookie and token issuer. Admin verification only accepts
 * the `jackie-admin` issuer, so a guest token can never open /admin,
 * even though both are signed with AUTH_SECRET.
 */

const COOKIE_NAME = 'jackie_guest';
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // a year, so it can be revisited
const ISSUER = 'jackie-guest';

const get = (k: string): string | undefined =>
  (import.meta.env as Record<string, string | undefined>)[k] ?? process.env[k];

/** Throws if the site has no AUTH_SECRET to sign with. */
export function signingKey(): Uint8Array {
  const secret = get('AUTH_SECRET');
  if (!secret) throw new Error('AUTH_SECRET is not set.');
  return new TextEncoder().encode(secret);
}

export async function startGuestSession(cookies: AstroCookies, account: Account): Promise<void> {
  const token = await new SignJWT({ role: 'guest' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(account.id)
    .setIssuedAt()
    .setIssuer(ISSUER)
    .setExpirationTime(`${COOKIE_MAX_AGE}s`)
    .sign(signingKey());
  cookies.set(COOKIE_NAME, token, {
    path: '/',
    httpOnly: true,
    secure: import.meta.env.PROD,
    sameSite: 'lax',
    maxAge: COOKIE_MAX_AGE,
  });
}

export function endGuestSession(cookies: AstroCookies): void {
  cookies.delete(COOKIE_NAME, { path: '/' });
}

/** The signed-in account. Deleting an account signs it out everywhere. */
export async function currentGuest(cookies: AstroCookies): Promise<Account | null> {
  const token = cookies.get(COOKIE_NAME)?.value;
  if (!token) return null;
  let id: string | undefined;
  try {
    id = (await jwtVerify(token, signingKey(), { issuer: ISSUER, algorithms: ['HS256'] })).payload.sub;
  } catch {
    return null;
  }
  return id ? getAccount(id) : null;
}

// Guessing limits: per visitor, and per username however many visitors try it.
const MINUTE = 60_000;
const limits = (ip: string, username: string) => {
  const key = (s: string) => createHash('sha256').update(s).digest('hex');
  return [
    { id: key(`ip:${ip}`), max: 10, windowMs: 10 * MINUTE },
    { id: key(`user:${username.toLowerCase()}`), max: 60, windowMs: 60 * MINUTE },
  ];
};

export async function isLockedOut(ip: string, username: string): Promise<boolean> {
  const counts = await Promise.all(limits(ip, username).map(async (l) => (await failuresFor(l.id)) >= l.max));
  return counts.some(Boolean);
}

export async function recordFailure(ip: string, username: string): Promise<void> {
  for (const l of limits(ip, username)) await addFailure(l.id, l.windowMs);
}

export async function forgetFailures(ip: string, username: string): Promise<void> {
  await clearFailures(limits(ip, username).map((l) => l.id));
}
