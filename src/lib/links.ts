/** Only http(s) links are ever turned into clickable anchors. */
export function safeHref(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
}

/** Short label for a link: "amazon.com" from "https://www.amazon.com/dp/123". */
export function linkLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/**
 * Normalizes what someone typed into the link box. Adds https:// when they
 * paste "amazon.com/…". Returns null for empty input and throws for links
 * that can't be used.
 */
export function normalizeUserUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  const href = safeHref(withScheme);
  if (!href || !new URL(href).hostname.includes('.')) {
    throw new Error("That link doesn't look right. Try copying it from your browser's address bar.");
  }
  return href;
}
