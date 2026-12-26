import type { APIRoute } from 'astro';
import { endGuestSession } from '@/lib/guest-auth';

export const prerender = false;

export const POST: APIRoute = ({ cookies, redirect }) => {
  endGuestSession(cookies);
  return redirect('/secret', 303);
};
