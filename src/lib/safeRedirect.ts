/**
 * Returns a same-site path for a user-supplied ?redirect= value, or the
 * fallback. Stops links like /login?redirect=https://evil.example from sending
 * a customer off-site right after they sign in.
 */
export function safeRedirect(target: string | null | undefined, fallback: string): string {
  if (!target || !target.startsWith('/')) return fallback;

  const base = 'https://kickat.invalid';
  try {
    // The URL parser normalises tricks such as "//host", "/\\host" and "/\t/host".
    const url = new URL(target, base);
    return url.origin === base ? `${url.pathname}${url.search}${url.hash}` : fallback;
  } catch {
    return fallback;
  }
}
