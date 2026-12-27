/**
 * Server-only: the door every /api/... route stands behind (`behindSeal`). It opens what the browser sealed (see `seal.ts`), seals the reply,
 * and turns away what can't be right: another site calling, something unsealed (live), too much, or a body that isn't what it says.
 */
import { createCipheriv, createDecipheriv, createECDH, createHash, hkdfSync, randomBytes } from 'node:crypto';
import { gzipSync } from 'node:zlib';

const live = process.env.NODE_ENV === 'production';
/** The largest file Atlas takes is 10 MB. */
const MOST = 11 * 1024 * 1024;

/** Made from SEAL_KEY, so every server has the same one. Without it, a new one with each start: fine for one server, pages open then fetch the new one. */
function ourKey() {
  const from = process.env.SEAL_KEY?.trim();
  if (live && (from?.length ?? 0) < 32) console.warn('SEAL_KEY is missing or shorter than 32 characters: using a new key for this start. With more than one server it must be set (openssl rand -hex 32).');
  const pair = createECDH('prime256v1');
  pair.setPrivateKey(from && from.length >= 32 ? createHash('sha256').update(`atlas-seal ${from}`).digest() : randomBytes(32).fill(1, 0, 1));
  const key = pair.getPublicKey('base64url');
  return { pair, key, id: createHash('sha256').update(key).digest('base64url').slice(0, 10) };
}
let ours: ReturnType<typeof ourKey> | undefined;
const mine = () => (ours ??= ourKey());
export const publicKey = () => ({ id: mine().id, key: mine().key });

const refuse = (status: number, code: string, message: string, headers = {}) => Response.json({ code, message }, { status, headers });

function open(key: Buffer, what: string, sealed: Buffer) {
  const d = createDecipheriv('aes-256-gcm', key, sealed.subarray(0, 12), { authTagLength: 16 });
  d.setAAD(Buffer.from(what));
  d.setAuthTag(sealed.subarray(-16));
  return Buffer.concat([d.update(sealed.subarray(12, -16)), d.final()]);
}
function close(key: Buffer, what: string, plain: Buffer) {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv, { authTagLength: 16 });
  c.setAAD(Buffer.from(what));
  return Buffer.concat([iv, c.update(plain), c.final(), c.getAuthTag()]);
}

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

export function behindSeal<C>(handler: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    const url = new URL(req.url), change = !['GET', 'HEAD'].includes(req.method), what = `${req.method} ${url.pathname}`;
    // Browsers say themselves where a call comes from. Only our own pages may change something.
    const from = req.headers.get('sec-fetch-site');
    if (change && from && from !== 'same-origin' && from !== 'none') return refuse(403, 'OTHER_SITE', 'This can only be done on Atlas itself.');
    let body = change ? await bodyOf(req) : Buffer.alloc(0);
    if (!body) return refuse(413, 'TOO_LARGE', 'This is too large. The most Atlas takes is 10 MB.');

    const head = req.headers.get('x-atlas-sealed');
    if (!head) {
      if (live && change) return refuse(400, 'NOT_SEALED', 'This page is out of date. Reload it and try again.');
      return run(handler, new Request(url, { method: req.method, headers: req.headers, ...(body.length && { body: new Uint8Array(body) }) }), ctx);
    }

    const [id, theirs, packs, nonce] = head.split('.');
    if (id !== mine().id) return refuse(409, 'SEAL_CHANGED', 'This page is out of date. Reload it and try again.', { 'x-atlas-seal': 'changed' });
    let key: Buffer;
    try {
      const secret = mine().pair.computeSecret(theirs, 'base64url');
      key = Buffer.from(hkdfSync('sha256', secret, theirs, 'atlas-seal-1', 32));
      const q = req.headers.get('x-atlas-q');
      if (q) url.search = open(key, `q ${what} ${nonce}`, Buffer.from(q, 'base64url')).toString();
      if (body.length) body = open(key, `in ${what} ${nonce}`, body);
    } catch {
      return refuse(400, 'SEAL_BROKEN', 'This was changed on its way to Atlas. Reload the page and try again.');
    }
    const res = await run(handler, new Request(url, { method: req.method, headers: req.headers, ...(body.length && { body: new Uint8Array(body) }) }), ctx);

    const plain = Buffer.from(await res.arrayBuffer()), type = res.headers.get('content-type') ?? '';
    if (!plain.length) return new Response(null, { status: res.status, headers: res.headers });
    // Locked text can't be made smaller any more on the way, so that comes first: many of our people pay per megabyte.
    const pack = packs === 'z' && plain.length > 500 && /json|text|csv/.test(type);
    const headers = new Headers(res.headers);
    headers.set('content-type', 'application/octet-stream');
    headers.set('x-atlas-type', type);
    headers.set('cache-control', 'no-store');
    const sealed = close(key, `out ${what} ${nonce} ${res.status}`, Buffer.concat([Buffer.from([pack ? 1 : 0]), pack ? gzipSync(plain) : plain]));
    return new Response(new Uint8Array(sealed), { status: res.status, headers });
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
