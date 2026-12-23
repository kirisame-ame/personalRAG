export type ContentKind = "research" | "writings";

export type ContentEntry = {
  id: string;
  url: string;
  title: string;
  description: string;
  publication_date: string;
  thumbnail_url: string;
  created_at: string;
  updated_at: string;
};

type ContentCache = {
  entries?: ContentEntry[];
  stale: boolean;
  version: number;
};

const contentCache = new Map<ContentKind, ContentCache>();
const contentRequests = new Map<
  ContentKind,
  { version: number; token: symbol; promise: Promise<ContentEntry[]> }
>();

function getContentCache(kind: ContentKind) {
  let cache = contentCache.get(kind);
  if (!cache) {
    cache = { stale: true, version: 0 };
    contentCache.set(kind, cache);
  }
  return cache;
}

export function getCachedContentEntries(kind: ContentKind) {
  const cache = contentCache.get(kind);
  return cache && !cache.stale ? cache.entries : undefined;
}

export function markContentStale(kind: ContentKind) {
  const cache = getContentCache(kind);
  cache.stale = true;
  cache.version += 1;
}

export function getContentEntries(kind: ContentKind): Promise<ContentEntry[]> {
  const cache = getContentCache(kind);
  if (cache.entries && !cache.stale) return Promise.resolve(cache.entries);

  const activeRequest = contentRequests.get(kind);
  if (activeRequest?.version === cache.version) return activeRequest.promise;

  const version = cache.version;
  const token = Symbol(kind);
  const promise = (async () => {
    const response = await fetch(`${getApiBaseUrl()}/content/${kind}`);
    if (!response.ok) throw new Error("Archive unavailable");
    const data = (await response.json()) as { items: ContentEntry[] };

    if (cache.version !== version) return getContentEntries(kind);

    cache.entries = data.items;
    cache.stale = false;
    return data.items;
  })().finally(() => {
    if (contentRequests.get(kind)?.token === token) {
      contentRequests.delete(kind);
    }
  });

  contentRequests.set(kind, { version, token, promise });
  return promise;
}

export function getApiBaseUrl() {
  return (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");
}

export function resolveApiUrl(path: string) {
  return `${getApiBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}

const FALLBACK_ERROR = "The request could not be completed.";

export async function readApiError(response: Response) {
  let raw = "";
  try {
    raw = await response.text();
  } catch {
    return FALLBACK_ERROR;
  }
  if (!raw) return FALLBACK_ERROR;

  try {
    const payload = JSON.parse(raw) as { detail?: unknown };
    const detail = payload?.detail;
    if (typeof detail === "string" && detail) return detail;
    if (Array.isArray(detail)) {
      const messages = detail
        .map((item) =>
          item && typeof item === "object" && "msg" in item
            ? String((item as { msg?: unknown }).msg ?? "")
            : "",
        )
        .filter(Boolean);
      if (messages.length) return messages.join("; ");
    }
    return FALLBACK_ERROR;
  } catch {
    return raw;
  }
}
