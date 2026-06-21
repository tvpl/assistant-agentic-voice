import { useStore } from "./store";

/** fetch que injeta o header X-API-Key quando uma chave está configurada. */
export function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const key = useStore.getState().apiKey;
  const headers = new Headers(init.headers);
  if (key) headers.set("X-API-Key", key);
  return fetch(input, { ...init, headers });
}

/** Anexa ?key= a uma URL para downloads via link (anchors não enviam headers). */
export function withKey(url: string): string {
  const key = useStore.getState().apiKey;
  if (!key) return url;
  return url + (url.includes("?") ? "&" : "?") + "key=" + encodeURIComponent(key);
}
