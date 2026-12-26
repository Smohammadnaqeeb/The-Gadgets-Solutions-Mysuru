/**
 * Returns `path` only if it is a same-site relative path; otherwise `fallback`.
 * Rejects protocol-relative ("//evil.com") and backslash variants ("/\\evil.com",
 * which browsers normalise to "//evil.com"), and any control characters.
 */
export function safeRedirectPath(path: unknown, fallback = "/account"): string {
  if (typeof path !== "string" || path.length > 512) return fallback;
  if (!path.startsWith("/") || path.startsWith("//") || path.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f\\]/.test(path)) return fallback;
  return path;
}
