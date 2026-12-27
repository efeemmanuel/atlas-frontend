/**
 * Server-only: the door every /api/... route stands behind (`guarded`). It turns away what can't be right: another site trying to change
 * something, a body that is too large, or a body that isn't what it says. HTTPS already keeps what is sent private on the way.
 */
/** The largest file Atlas takes is 10 MB. */
const MOST = 11 * 1024 * 1024;

const refuse = (status: number, code: string, message: string) => Response.json({ code, message }, { status });

/** null = too much. Read piece by piece, so nobody can fill the memory. */
async function bodyOf(req: Request): Promise<Buffer | null> {
  const parts: Uint8Array[] = [];
  let size = 0;
  if (Number(req.headers.get('content-length') ?? 0) > MOST) return null;
  for (const r = req.body?.getReader(); r; ) {
    const { done, value } = await r.read();
    if (done) break;
    if ((size += value.length) > MOST) { void r.cancel().catch(() => null); return null; }
    parts.push(value);
  }
  return Buffer.concat(parts);
}

type Handler<C> = (req: Request, ctx: C) => Promise<Response>;

export function guarded<C>(handler: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    const change = !['GET', 'HEAD'].includes(req.method);
    // Browsers say themselves where a call comes from. Only our own pages may change something.
    const from = req.headers.get('sec-fetch-site');
    if (change && from && from !== 'same-origin' && from !== 'none') return refuse(403, 'OTHER_SITE', 'This can only be done on Atlas itself.');
    const body = change ? await bodyOf(req) : Buffer.alloc(0);
    if (!body) return refuse(413, 'TOO_LARGE', 'This is too large. The most Atlas takes is 10 MB.');
    return run(handler, new Request(req.url, { method: req.method, headers: req.headers, ...(body.length && { body: new Uint8Array(body) }) }), ctx);
  };
}

/** A body that is no JSON, or not the kind a route expects, is the sender's mistake, not a crash. */
async function run<C>(handler: Handler<C>, req: Request, ctx: C) {
  try {
    return await handler(req, ctx);
  } catch (e) {
    if (e instanceof SyntaxError || e instanceof TypeError) {
      console.warn(`${req.method} ${new URL(req.url).pathname}: ${e.message}`);
      return refuse(400, 'BAD_REQUEST', 'Atlas could not read this. Reload the page and try again.');
    }
    throw e;
  }
}
