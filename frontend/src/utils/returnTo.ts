/**
 * Validates that a `returnTo` query parameter is a safe, same-origin relative path.
 * Rejects external URLs, protocol-relative URLs (`//`), backslashes, and control characters.
 * Falls back to `/${lang}/dashboard` (Student-only SPA default; never references admin paths).
 */
export function sanitizeReturnTo(raw: string | null | undefined, lang: string): string {
  const safeLang = lang === 'ar' ? 'ar' : 'en';
  const fallback = `/${safeLang}/dashboard`;

  if (!raw || typeof raw !== 'string') {
    return fallback;
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return fallback;
  }

  // Reject control characters, backslashes, or non-leading-slash paths
  if (trimmed.includes('\\')) {
    return fallback;
  }
  for (let i = 0; i < trimmed.length; i += 1) {
    const code = trimmed.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return fallback;
    }
  }

  // Must start with a single `/` and NOT `//`
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return fallback;
  }

  // Reject any scheme-like prefix before the first `?` or `#`
  const pathOnly = trimmed.split(/[?#]/)[0];
  if (pathOnly.includes(':')) {
    return fallback;
  }

  // Avoid redirecting back to auth screens in a loop
  if (/^\/(en|ar)\/(login|register|forgot-password|reset-password)(\/|$)/i.test(pathOnly)) {
    return fallback;
  }

  return trimmed;
}
