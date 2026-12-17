const API_BASE =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, "") ||
  "http://localhost:8000";

const REQUEST_TIMEOUT_MS = 10_000;

export interface SearchRequest {
  query: string;
  limit?: number;
  category?: string | null;
  script?: string | null;
}

export interface SearchResultItem {
  id: string;
  score: number;
  problem: string;
  solution: string;
  category: string;
  script: string;
  problem_id: string;
}

export interface SearchResponse {
  query_clean: string;
  embedding_ms: number;
  qdrant_ms: number;
  total_ms: number;
  embedding_preview: number[];
  vector_size: number;
  filter_used: Record<string, string>;
  results: SearchResultItem[];
}

export interface StatsResponse {
  points_count: number;
  collection: string;
  model: string;
  vector_size: number;
}

export interface CategoriesResponse {
  categories: string[];
}

export type BenchmarkRow = Record<string, string>;

async function fetchJson<T>(
  path: string,
  options: RequestInit = {},
  externalSignal?: AbortSignal
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    });
    if (!res.ok) {
      let message = `HTTP ${res.status}`;
      try {
        const errBody = await res.json();
        if (errBody?.error?.message) {
          message = `${errBody.error.message} (${res.status})`;
        }
      } catch {
        // ignore JSON parse failure
      }
      throw new Error(message);
    }
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timeoutId);
    externalSignal?.removeEventListener("abort", onExternalAbort);
  }
}

export function searchProblems(
  payload: SearchRequest,
  signal?: AbortSignal
): Promise<SearchResponse> {
  return fetchJson<SearchResponse>(
    "/api/search",
    { method: "POST", body: JSON.stringify(payload) },
    signal
  );
}

export function getCategories(signal?: AbortSignal): Promise<CategoriesResponse> {
  return fetchJson<CategoriesResponse>("/api/categories", {}, signal);
}

export function getStats(signal?: AbortSignal): Promise<StatsResponse> {
  return fetchJson<StatsResponse>("/api/stats", {}, signal);
}

export function getBenchmarks(signal?: AbortSignal): Promise<BenchmarkRow[]> {
  return fetchJson<BenchmarkRow[]>("/api/benchmarks", {}, signal);
}
