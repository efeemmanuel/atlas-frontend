/**
 * Works for a rider's page (/r/...) and a delivery link (/d/...), so both open and can be used without network.
 *   opening     the page and what it is built from are kept, and used when the network doesn't answer
 *   sending     what was done without network waits in the phone's own database ("outbox"); this file alone sends it, oldest first,
 *               when the network is back (also with the page closed, where the browser allows that). Atlas counts the same answer once.
 * What the API says is never kept here; the page keeps its own last list (src/lib/offline.ts).
 */
const KEPT = 'atlas-rider-1';
const MOST = 250;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

const ourPage = (url) => /^\/(r|d)\//.test(url.pathname);
const built = (url) => url.pathname.startsWith('/_next/static/');

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (e.request.mode === 'navigate' && ourPage(url)) e.respondWith(page(e.request, url));
  // Their names change with their content, so a kept one is never old.
  else if (built(url)) e.respondWith(caches.match(url.href).then((hit) => hit || fetch(e.request).then((r) => keep(url.href, r))));
});

async function keep(address, r) {
  if (r.ok) await (await caches.open(KEPT)).put(address, r.clone()).catch(() => null);
  return r;
}

/** Fresh when there is network; a network that says nothing for six seconds counts as none. */
async function page(request, url) {
  const address = url.origin + url.pathname, old = await caches.match(address);
  const fresh = fetch(request).then((r) => keep(address, r));
  if (!old) return fresh;
  fresh.catch(() => null);
  return Promise.race([fresh.then((r) => (r.status >= 500 ? old : r)), new Promise((done) => setTimeout(done, 6000, old))]).catch(() => old);
}

self.addEventListener('message', (e) => {
  // The first visit loaded everything before this file was here: the page says what it uses.
  if (e.data?.keep) e.waitUntil(keepAll(e.data.keep));
  if (e.data?.send) e.waitUntil(send());
});
self.addEventListener('sync', (e) => {
  // Failing asks the browser to try again later.
  if (e.tag === 'outbox') e.waitUntil(send().then((left) => { if (left) throw new Error('No network yet'); }));
});

async function keepAll(addresses) {
  const box = await caches.open(KEPT);
  await Promise.all(addresses.map(async (a) => {
    const url = new URL(a, self.location.origin);
    if (url.origin !== self.location.origin || !(built(url) || ourPage(url)) || (await box.match(url.href))) return;
    await fetch(url.href).then((r) => keep(url.href, r)).catch(() => null);
  }));
  const all = await box.keys(); // oldest first
  await Promise.all(all.slice(0, Math.max(0, all.length - MOST)).map((k) => box.delete(k)));
}

/** The same database as src/lib/offline.ts. */
const db = () => new Promise((ok, no) => {
  const r = indexedDB.open('atlas', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('outbox', { keyPath: 'id' });
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
const ask = async (mode, what) => {
  const d = await db();
  try {
    return await new Promise((ok, no) => {
      const t = d.transaction('outbox', mode), r = what(t.objectStore('outbox'));
      t.oncomplete = () => ok(r.result);
      t.onerror = t.onabort = () => no(t.error);
    });
  } finally {
    d.close();
  }
};

/** Sealed like everything a page sends: src/lib/seal.ts says how. A fresh key for each time, because this file is stopped and started all the time. */
const enc = new TextEncoder(), CURVE = { name: 'ECDH', namedCurve: 'P-256' };
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
async function post(path, body) {
  const signal = AbortSignal.timeout(60000), atlas = await (await fetch('/api/seal', { cache: 'no-store', signal })).json();
  const mine = await crypto.subtle.generateKey(CURVE, false, ['deriveBits']), pub = b64(await crypto.subtle.exportKey('raw', mine.publicKey));
  const theirs = await crypto.subtle.importKey('raw', unb64(atlas.key), CURVE, false, []);
  const secret = await crypto.subtle.importKey('raw', await crypto.subtle.deriveBits({ name: 'ECDH', public: theirs }, mine.privateKey, 256), 'HKDF', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode(pub), info: enc.encode('atlas-seal-1') }, secret, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const nonce = b64(crypto.getRandomValues(new Uint8Array(12))), iv = crypto.getRandomValues(new Uint8Array(12)), what = `POST ${path} ${nonce}`;
  const locked = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(`in ${what}`) }, key, enc.encode(body));
  const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-atlas-sealed': `${atlas.id}.${pub}..${nonce}` }, body: new Blob([iv, locked]), signal });
  if (r.headers.get('x-atlas-type') === null) return r.status === 409 && r.headers.get('x-atlas-seal') ? null : r; // null: another key just now, it goes out next time
  const got = new Uint8Array(await r.arrayBuffer());
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: got.subarray(0, 12), additionalData: enc.encode(`out ${what} ${r.status}`) }, key, got.subarray(12));
  return new Response(plain.slice(1), { status: r.status });
}

let sending = null;
/** One at a time, whoever asks. Says how many still wait for network. */
const send = () => (sending ??= sendAll().finally(() => { sending = null; }));

async function sendAll() {
  const waiting = (await ask('readonly', (s) => s.getAll())).filter((x) => !x.problem).sort((a, b) => a.at - b.at);
  let left = waiting.length;
  for (const x of waiting) {
    // How long ago, by this phone: its clock may be wrong, but the time between is not.
    const body = JSON.stringify({ ...x.body, ref: x.id, ago: Math.min(604800, Math.max(1, Math.round((Date.now() - x.at) / 1000))) });
    const r = await post(`/api${x.path}`, body).catch(() => null);
    if (!r || r.status >= 500 || r.status === 429 || r.status === 408) break;
    if (r.ok) await ask('readwrite', (s) => s.delete(x.id));
    else {
      const why = await r.json().catch(() => null);
      await ask('readwrite', (s) => s.put({ ...x, problem: (Array.isArray(why?.message) ? why.message[0] : why?.message) || "Atlas didn't take it." }));
    }
    left--;
    await tell();
  }
  return left;
}
const tell = async () => (await self.clients.matchAll({ includeUncontrolled: true })).forEach((c) => c.postMessage('outbox'));
