/** Browser-side calls. They go to this app's /api/..., which adds the token. Always through `sealedFetch`, never a plain fetch. */
import { sealedFetch } from './seal';

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

/** The business this page was opened in, once known: a platform admin's choice, or 'own' for its own people. */
let openedIn: string | undefined;
export const setOpenedIn = (v: string) => {
  openedIn = v;
};
const base = (): Record<string, string> => (openedIn ? { 'x-atlas-in': openedIn } : {});
const signInPage = (path: string) => (path.startsWith('/platform') || (openedIn && openedIn !== 'own') ? '/platform/login' : '/login');

/** The API sends { code, message }; validation errors send message as a list. */
function failed(status: number, data: any, path: string) {
  const msg = Array.isArray(data?.message) ? data.message[0] : data?.message;
  if (status === 401 && typeof window !== 'undefined' && !path.startsWith('/session') && !path.startsWith('/platform-session')) window.location.href = signInPage(path);
  return new ApiError(status, data?.code ?? 'ERROR', msg ?? 'Something went wrong. Please try again.');
}

/** Something between here and the API can answer with a web page instead of JSON. */
function readJson(text: string) {
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError(502, 'BAD_REPLY', "Atlas gave an answer this page couldn't read. Try again in a moment.");
  }
}

/** How many calls are on their way, so a page can show it is loading (e.g. after a branch change). */
let inFlight = 0;
const watchers = new Set<(n: number) => void>();
const tell = (d: number) => {
  inFlight += d;
  watchers.forEach((w) => w(inFlight));
};
export const callsInFlight = () => inFlight;
export function watchCalls(fn: (n: number) => void) {
  watchers.add(fn);
  return () => void watchers.delete(fn);
}

/** A body is sent as JSON, except FormData (file uploads), which goes as it is. */
export async function api<T = any>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  tell(1);
  try {
    return await call<T>(path, init);
  } finally {
    tell(-1);
  }
}

async function call<T>(path: string, init: { method?: string; body?: unknown }): Promise<T> {
  const form = init.body instanceof FormData ? init.body : undefined;
  const res = await sealedFetch(`/api${path}`, {
    method: init.method ?? 'GET',
    headers: { ...base(), ...(init.body !== undefined && !form && { 'content-type': 'application/json' }) },
    body: form ?? (init.body !== undefined ? JSON.stringify(init.body) : undefined),
  });
  const text = await res.text();
  const data = text ? readJson(text) : null;
  if (!res.ok) throw failed(res.status, data, path);
  return data as T;
}

/** A file only signed-in people may see (a photo), as an address this page can show. Give it back with URL.revokeObjectURL. */
export async function fileUrl(path: string) {
  const res = await sealedFetch(`/api${path}`, { headers: base() });
  if (!res.ok) throw failed(res.status, await res.json().catch(() => null), path);
  return URL.createObjectURL(await res.blob());
}

/** Saves a file the API makes (CSV, Excel) under the name the API gives it. */
export async function download(path: string) {
  const res = await sealedFetch(`/api${path}`, { headers: base() });
  if (!res.ok) throw failed(res.status, await res.json().catch(() => null), path);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(await res.blob());
  a.download = res.headers.get('content-disposition')?.match(/filename="([^"]+)"/)?.[1] ?? 'download';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
