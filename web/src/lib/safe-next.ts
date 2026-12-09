/** Where to go after a complainant signs in (9 Dec 2026): only a same-site path, never a full URL from the address bar. Browser-safe. */
export function safeNext(next: string | undefined | null, fallback = "/account"): string {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;
}
