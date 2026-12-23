// Small fetch wrapper for the AutoDashMaker API.
import { authFetch } from '@/lib/auth';

const BASE = '/api';

/** Anything that changes data (a non-GET, except the read-only batch `/data` calls) tells listeners, so caches never serve stale results. */
const writeListeners = new Set<() => void>();
export const onWrite = (fn: () => void) => { writeListeners.add(fn); };
const isRead = (method: string, path: string) => method === 'GET' || /\/data(\?|$)/.test(path) || path.startsWith('/voice/');

const RETRY_WAITS = [1000, 2000, 4000, 8000, 15000];

async function request<T>(method: string, path: string, body?: unknown, isForm = false, signal?: AbortSignal): Promise<T> {
  const init: RequestInit = { method, headers: {}, signal };
  if (body !== undefined) {
    if (isForm) {
      init.body = body as FormData;
    } else {
      (init.headers as Record<string, string>)['Content-Type'] = 'application/json';
      init.body = JSON.stringify(body);
    }
  }
  let res = await authFetch(`${BASE}${path}`, init);
  // a restart during a deploy takes a few seconds: reads wait it out instead of leaving widgets on an error
  for (const wait of RETRY_WAITS) {
    if (!isRead(method, path) || ![502, 503, 504].includes(res.status) || signal?.aborted) break;
    await new Promise((done) => setTimeout(done, wait));
    res = await authFetch(`${BASE}${path}`, init);
  }
  if (!res.ok) {
    let detail = statusMessage(res.status, res.statusText);
    let code: string | undefined;
    let hint: string | undefined;
    try {
      const data = await res.json();
      if (typeof data?.detail === 'string') detail = data.detail;
      else if (Array.isArray(data?.detail)) detail = data.detail.map((d: { msg?: string }) => d.msg ?? JSON.stringify(d)).join('; ');
      code = data?.code;
      hint = data?.hint;
    } catch {
      /* keep default */
    }
    throw new ApiError(hint ? `${detail} ${hint}` : detail, res.status, code);
  }
  if (!isRead(method, path)) writeListeners.forEach((fn) => fn());
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/** Every failed call: the plain message plus the HTTP status and the backend's stable `code` (e.g. 'quota.limit'),
 *  so screens can react to `err.code` instead of matching English text. */
export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Plain-language text for HTTP failures that carry no message of their own (gateway errors during a deploy, etc.). */
export function statusMessage(status: number, text = ''): string {
  if (status === 502 || status === 503 || status === 504) return 'The server is restarting or busy (an update may be rolling out). Wait a few seconds and try again.';
  if (status === 401) return 'Your session has ended. Sign in again.';
  if (status === 413) return 'That is too large to send. Try a smaller file.';
  if (status === 429) return 'Too many requests right now. Wait a moment and try again.';
  return `${status} ${text}`.trim();
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown, signal?: AbortSignal) => request<T>('POST', path, body, false, signal),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
  del: <T>(path: string) => request<T>('DELETE', path),
  upload: <T>(path: string, file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return request<T>('POST', path, fd, true);
  },
  /** POST a ready-made FormData (several fields, or a Blob with its own file name). */
  form: <T>(path: string, fd: FormData) => request<T>('POST', path, fd, true),
};
