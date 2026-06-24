import { useStore } from "./store";

/** Base do backend: vazio = mesma origem; ou uma URL absoluta (modo backoffice). */
export function apiBase(): string {
  return (useStore.getState().backendUrl ?? "").replace(/\/$/, "");
}

/** Resolve um caminho de API contra a base configurada. */
export function apiUrl(path: string): string {
  return apiBase() + path;
}

/** fetch que injeta o header X-API-Key e resolve a base do backend. */
export function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const key = useStore.getState().apiKey;
  const headers = new Headers(init.headers);
  if (key) headers.set("X-API-Key", key);
  const url = input.startsWith("http") ? input : apiUrl(input);
  return fetch(url, { ...init, headers });
}

/** Anexa ?key= a uma URL para downloads via link (anchors não enviam headers). */
export function withKey(url: string): string {
  const full = url.startsWith("http") ? url : apiUrl(url);
  const key = useStore.getState().apiKey;
  if (!key) return full;
  return full + (full.includes("?") ? "&" : "?") + "key=" + encodeURIComponent(key);
}
