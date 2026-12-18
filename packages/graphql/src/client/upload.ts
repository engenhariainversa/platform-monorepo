import { BASE_URL } from "./config";

/**
 * Resolves an upload path returned by the API (e.g. `/uploads/live.png`) into a
 * fully-qualified URL. Absolute URLs are returned untouched.
 *
 * @param path     The stored path or absolute URL.
 * @param baseUrl  The host serving the files. Defaults to `BASE_URL`.
 */
export function getUploadUrl(path: string, baseUrl: string = BASE_URL): string {
  if (!path) return "";
  if (path.startsWith("http")) return path;
  return `${baseUrl}${path}`;
}

/**
 * Uploads a file to `<baseUrl>/uploads`. The CMS passes `/api`: its same-origin proxy attaches the
 * staff session from the HttpOnly cookie. Returns the stored path (feed it back through
 * `getUploadUrl` to display).
 */
export async function uploadFile(
  file: File,
  baseUrl: string = BASE_URL,
): Promise<{ url: string; filename: string }> {
  const formData = new FormData();
  formData.append("file", file);

  const res = await fetch(`${baseUrl}/uploads`, { method: "POST", body: formData });

  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new Error(json.message || "Erro ao fazer upload");
  }

  return res.json();
}
