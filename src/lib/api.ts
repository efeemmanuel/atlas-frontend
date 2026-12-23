/** Browser-side calls. They go to this app's /api/..., which adds the token. */

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

/** The API sends { code, message }; validation errors send message as a list. */
function failed(status: number, data: any, path: string) {
  const msg = Array.isArray(data?.message) ? data.message[0] : data?.message;
  if (status === 401 && typeof window !== 'undefined' && !path.startsWith('/session')) window.location.href = '/login';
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

/** A body is sent as JSON, except FormData (file uploads), which goes as it is. */
export async function api<T = any>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const form = init.body instanceof FormData ? init.body : undefined;
  const res = await fetch(`/api${path}`, {
    method: init.method ?? 'GET',
    headers: init.body !== undefined && !form ? { 'content-type': 'application/json' } : undefined,
    body: form ?? (init.body !== undefined ? JSON.stringify(init.body) : undefined),
  });
  const text = await res.text();
  const data = text ? readJson(text) : null;
  if (!res.ok) throw failed(res.status, data, path);
  return data as T;
}

/** Saves a file the API makes (CSV, Excel) under the name the API gives it. */
export async function download(path: string) {
  const res = await fetch(`/api${path}`);
  if (!res.ok) throw failed(res.status, await res.json().catch(() => null), path);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(await res.blob());
  a.download = res.headers.get('content-disposition')?.match(/filename="([^"]+)"/)?.[1] ?? 'download';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
