export type ContentKind = "papers" | "publications";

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

export function getApiBaseUrl() {
  return (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");
}

export function resolveApiUrl(path: string) {
  return `${getApiBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}

export async function readApiError(response: Response) {
  try {
    const payload = (await response.json()) as { detail?: string };
    return payload.detail || "The request could not be completed.";
  } catch {
    return (await response.text()) || "The request could not be completed.";
  }
}
