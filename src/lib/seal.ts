/**
 * The browser's half of sealing: what goes to Atlas and what comes back is locked here, on top of https, so nothing readable shows in network
 * tools, in a proxy in between, or in a log. The other half is `seal-server.ts`; `public/sw.js` has a small copy for what waited without network.
 *
 *   the key     Atlas's public key (GET /api/seal) and a pair made fresh for this page give one shared key only the two of them can work out
 *   a request   x-atlas-sealed: <key id>.<this page's public key>.<z when it can unpack>, the body as <12 random bytes><locked>, the search part of the address in x-atlas-q
 *   a reply     the same way, its real kind in x-atlas-type, tied to its request so replies can't be swapped
 * The person's own browser can always read their own data. That is not what this hides.
 */
const enc = new TextEncoder();
export const b64 = (b: ArrayBuffer | Uint8Array<ArrayBuffer>) => btoa(Array.from(new Uint8Array(b), (x) => String.fromCharCode(x)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

interface Shared { head: string; key: CryptoKey }
const KEPT = 'atlas.seal', CURVE = { name: 'ECDH', namedCurve: 'P-256' };
let shared: Promise<Shared> | undefined;

/** Browsers only offer this over https and on localhost. Live, Atlas takes nothing unsealed. */
const canSeal = () => typeof crypto !== 'undefined' && !!crypto.subtle;
const unpacks = () => typeof DecompressionStream !== 'undefined';

async function atlasKey(fresh: boolean): Promise<{ id: string; key: string }> {
  // Kept, so an ordinary visit needs no extra trip on a slow network.
  try {
    const old = fresh ? null : JSON.parse(localStorage.getItem(KEPT) ?? 'null');
    if (old?.key) return old;
  } catch { /* unreadable: asked again */ }
  const r = await fetch('/api/seal', { cache: 'no-store' });
  if (!r.ok) throw new TypeError('No key');
  const got = await r.json();
  try { localStorage.setItem(KEPT, JSON.stringify(got)); } catch { /* full or closed: asked again next time */ }
  return got;
}

async function agree(fresh: boolean): Promise<Shared> {
  const [atlas, mine] = await Promise.all([atlasKey(fresh), crypto.subtle.generateKey(CURVE, false, ['deriveBits'])]);
  const theirs = await crypto.subtle.importKey('raw', unb64(atlas.key), CURVE, false, []);
  const secret = await crypto.subtle.importKey('raw', await crypto.subtle.deriveBits({ name: 'ECDH', public: theirs }, mine.privateKey, 256), 'HKDF', false, ['deriveKey']);
  const pub = b64(await crypto.subtle.exportKey('raw', mine.publicKey));
  const key = await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode(pub), info: enc.encode('atlas-seal-1') }, secret, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  return { head: `${atlas.id}.${pub}.${unpacks() ? 'z' : ''}`, key };
}
const share = (fresh = false) => {
  if (!shared || fresh) {
    const next = agree(fresh);
    shared = next;
    next.catch(() => { if (shared === next) shared = undefined; });
  }
  return shared;
};

async function lock(key: CryptoKey, what: string, plain: BufferSource) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), locked = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(what) }, key, plain);
  const out = new Uint8Array(12 + locked.byteLength);
  out.set(iv);
  out.set(new Uint8Array(locked), 12);
  return out;
}

/** fetch() to this app's /api/..., sealed both ways. The Response that comes back is already opened. */
export async function sealedFetch(address: string, init: { method?: string; headers?: Record<string, string>; body?: string | FormData } = {}, again = true): Promise<Response> {
  if (!canSeal()) return fetch(address, init);
  const { head, key } = await share(), method = init.method ?? 'GET', url = new URL(address, location.origin), what = `${method} ${url.pathname}`;
  // A form with a file gets its real kind (with the line between its parts) from the browser itself.
  const form = init.body instanceof FormData ? new Response(init.body) : null, type = form?.headers.get('content-type');
  const plain = form ? await form.arrayBuffer() : init.body !== undefined ? enc.encode(init.body as string) : null;
  const nonce = b64(crypto.getRandomValues(new Uint8Array(12)));
  const res = await fetch(url.pathname, {
    method,
    headers: {
      ...init.headers, ...(type && { 'content-type': type }), 'x-atlas-sealed': `${head}.${nonce}`,
      ...(url.search && { 'x-atlas-q': b64(await lock(key, `q ${what} ${nonce}`, enc.encode(url.search))) }),
    },
    body: plain && (await lock(key, `in ${what} ${nonce}`, plain)),
  });
  // Atlas has another key since this page opened. Nothing was done with the request, so it can go again.
  if (res.status === 409 && res.headers.get('x-atlas-seal') === 'changed' && again) {
    await share(true);
    return sealedFetch(address, init, false);
  }
  const real = res.headers.get('x-atlas-type');
  if (real === null) return res; // nothing in it, or something in between answered
  const got = new Uint8Array(await res.arrayBuffer());
  const opened = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: got.subarray(0, 12), additionalData: enc.encode(`out ${what} ${nonce} ${res.status}`) }, key, got.subarray(12)));
  const packed = opened[0] === 1, body = new Blob([opened.subarray(1)]);
  const headers = new Headers(res.headers);
  headers.set('content-type', real);
  return new Response(packed ? body.stream().pipeThrough(new DecompressionStream('gzip')) : body, { status: res.status, headers });
}
