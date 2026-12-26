/** Passes /api/<anything> to the Atlas API with the user's token (from the cookie). */
import { NextRequest } from 'next/server';
import { callApi, entered } from '@/lib/server-api';

async function pass(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  // A page belongs to the business it was opened in. After switching business in another tab, this one must not
  // go on saving into the new one.
  const opened = req.headers.get('x-atlas-in');
  if (path[0] !== 'platform' && opened && opened !== ((await entered()) ?? 'own')) {
    return Response.json({ code: 'BUSINESS_CHANGED', message: 'You moved to another business in another tab. Reload this page to go on there.' }, { status: 409 });
  }
  const hasBody = !['GET', 'HEAD'].includes(req.method);
  const res = await callApi(`/${path.join('/')}${req.nextUrl.search}`, {
    method: req.method,
    body: hasBody ? await req.arrayBuffer() : null,
    contentType: req.headers.get('content-type'),
  });
  // Pass the reply through as it is (JSON, CSV and Excel downloads alike).
  const headers = new Headers();
  for (const h of ['content-type', 'content-disposition', 'cache-control']) {
    const v = res.headers.get(h);
    if (v) headers.set(h, v);
  }
  return new Response(res.status === 204 ? null : await res.arrayBuffer(), { status: res.status, headers });
}

export { pass as GET, pass as POST, pass as PATCH, pass as PUT, pass as DELETE };
