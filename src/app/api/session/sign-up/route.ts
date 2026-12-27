/** POST /api/session/sign-up  the code of a company signing up: right, and its owner is signed in like at /api/session, or { waiting: true }. */
import { guarded } from '@/lib/guard';
import { signInAt } from '@/lib/server-api';

export const POST = guarded(async (req) => {
  const { id, code } = await req.json();
  return signInAt(`/sign-up/${encodeURIComponent(String(id))}/confirm`, { code });
});
