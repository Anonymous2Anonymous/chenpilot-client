export function getSafeApplicationPath(
  raw: string | null | undefined,
  fallback = '/chat',
): string {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 2048) {
    return fallback;
  }

  if (
    !raw.startsWith('/') ||
    raw.startsWith('//') ||
    raw.includes('\\') ||
    /[\u0000-\u001f\u007f]/.test(raw)
  ) {
    return fallback;
  }

  const [pathname] = raw.split(/[?#]/, 1);
  if (pathname === '/auth/login' || pathname === '/auth/register' || pathname === '/auth/callback') {
    return fallback;
  }

  return raw;
}
