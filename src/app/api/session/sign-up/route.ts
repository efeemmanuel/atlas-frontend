/** POST /api/session/sign-up  the code of a company signing up: right, and its owner is signed in like at /api/session, or { waiting: true }. */
import { behindSeal } from '@/lib/seal-server';
import { reachApi, saveTokens, visitor } from '@/lib/server-api';

export const POST = behindSeal(async (req) => {
  const { id, code } = await req.json();
  const res = await reachApi(`/sign-up/${encodeURIComponent(String(id))}/confirm`, { method: 'POST', headers: { ...(await visitor()), 'content-type': 'application/json' }, body: JSON.stringify({ code }) });
  const body = await res.json();
  if (!res.ok) return Response.json(body, { status: res.status });
  if (body.waiting) return Response.json({ waiting: true });
  await saveTokens(body);
  return Response.json({ waiting: false });
});
