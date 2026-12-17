/**
 * A call to the API that never turns an outage into a broken page (deploy-kit nextjs-seo-i18n).
 *
 * - success: remember it and return it;
 * - failure with an earlier good answer for `key`: return that one;
 * - failure with none: `fallback`.
 *
 * Memory is per process and bounded (LRU by Map insertion order). `key` names the whole call.
 */
const MAX_ENTRIES = 100;
const memory = new Map<string, unknown>();

export function resetLastGood(): void {
  memory.clear();
}

export async function withLastGood<T>(key: string, run: () => Promise<T>, fallback: T): Promise<T> {
  try {
    const result = await run();
    if (memory.has(key)) memory.delete(key);
    else if (memory.size >= MAX_ENTRIES) memory.delete(memory.keys().next().value as string);
    memory.set(key, result);
    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (memory.has(key)) {
      console.warn(`[api] unavailable (${message}); serving the last good answer for ${key}`);
      return memory.get(key) as T;
    }
    console.warn(`[api] unavailable (${message}); using the fallback for ${key}`);
    return fallback;
  }
}
