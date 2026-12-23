/** Passes /api/<anything> to the Atlas API with the user's token (from the cookie). */
import { NextRequest } from 'next/server';
import { callApi } from '@/lib/server-api';

async function pass(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const hasBody = !['GET', 'HEAD'].includes(req.method);
  const res = await callApi(`/${path.join('/')}${req.nextUrl.search}`, {
    method: req.method,
    body: hasBody ? await req.arrayBuffer() : null,
    contentType: req.headers.get('content-type'),
  });
  // Pass the reply through as it is (JSON, CSV and Excel downloads alike).
  const headers = new Headers();
  for (const h of ['content-type', 'content-disposition']) {
    const v = res.headers.get(h);
    if (v) headers.set(h, v);
  }
  return new Response(res.status === 204 ? null : await res.arrayBuffer(), { status: res.status, headers });
}

export { pass as GET, pass as POST, pass as PATCH, pass as PUT, pass as DELETE };
