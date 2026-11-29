// Each person's secret token travels in the URL fragment (#t=...), which
// browsers never send to a server. We also remember it on this device so the
// plain site address works next time.

const STORAGE_KEY = 'secret-santa-token';

const TOKEN_RE = /^[A-Za-z0-9_=-]{16,}$/;

export function tokenFromHash(hash: string): string | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const t = params.get('t');
  return t && TOKEN_RE.test(t) ? t : null;
}

/**
 * Finds the token in whatever someone pasted: the full link, a message that
 * contains the link (e.g. the whole text they were sent), or just the code.
 */
export function tokenFromPasted(text: string): string | null {
  const trimmed = text.trim();
  const inLink = trimmed.match(/#t=([A-Za-z0-9_=-]+)/);
  if (inLink) return TOKEN_RE.test(inLink[1]) ? inLink[1] : null;
  return TOKEN_RE.test(trimmed) ? trimmed : null;
}

export function personalLink(token: string, base: string): string {
  return `${base}#t=${token}`;
}

export function rememberToken(token: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, token);
  } catch {
    /* storage unavailable (private mode): the link still works */
  }
}

export function savedToken(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function forgetToken(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}
