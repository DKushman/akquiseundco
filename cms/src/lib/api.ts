// Kleine Hülle um die CMS-API. Ändernde Aufrufe senden x-cms: 1 (Schutz vor Cross-Site-Anfragen).
export class ApiError extends Error {
  constructor(message: string, public status: number, public log?: string) { super(message); }
}

async function call<T>(method: string, url: string, body?: unknown): Promise<T> {
  const isForm = body instanceof FormData;
  const res = await fetch(url, {
    method,
    credentials: 'same-origin',
    headers: method === 'GET' ? {} : { 'x-cms': '1', ...(isForm ? {} : { 'content-type': 'application/json' }) },
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error || `Fehler ${res.status}`, res.status, data.log);
  return data as T;
}

export const api = {
  get: <T>(url: string) => call<T>('GET', url),
  post: <T>(url: string, body?: unknown) => call<T>('POST', url, body ?? {}),
  put: <T>(url: string, body: unknown) => call<T>('PUT', url, body),
  del: <T>(url: string) => call<T>('DELETE', url),
};

export type MediaFile = { media: string; path: string; file: string; size: number; mtime: number };
export type PageInfo = { slug: string; title: string; path: string; home: boolean; url: string; parent?: string; childPath: string; menus: string[]; megaHost?: boolean };
export type MenuInfo = { id: string; label: string; usesDesc: boolean; mega: boolean };
export type TemplateInfo = { id: string; label: string; description: string; custom: boolean; parent?: string; blocks: string[] };
export type Status = { dirty: boolean; publishing: boolean; lastPublish: { at: number; ok: boolean } | null; previewReady: boolean; git: boolean };
export const mediaUrl = (file: string) => `/api/media/file?path=${encodeURIComponent(file)}`;
