/**
 * `?next=` after login: only a path of this site. Refuses `//host`, `/\host`, absolute URLs and
 * `javascript:`, and checks again after resolving dot-segments (`/.//evil.com` → `//evil.com`).
 */
export function safeNext(value: string | null | undefined, fallback = "/dashboard"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  try {
    const url = new URL(value, "http://cms.invalid");
    if (url.origin !== "http://cms.invalid") return fallback;
    const path = url.pathname + url.search + url.hash;
    if (path.startsWith("//") || path.startsWith("/\\")) return fallback;
    return path;
  } catch {
    return fallback;
  }
}
