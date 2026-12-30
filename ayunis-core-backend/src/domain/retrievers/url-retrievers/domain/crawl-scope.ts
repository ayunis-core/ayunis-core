import { UrlCrawlConstants } from './url-crawl.constants';

export function clampCrawlDepth(requested: number | undefined): number {
  const depth = requested ?? 0;
  if (depth < 0) return 0;
  return Math.min(depth, UrlCrawlConstants.MAX_DEPTH);
}

/** The host a site is known by, without `www.`; empty when `url` has none. */
export function siteOf(url: string): string {
  try {
    return withoutWww(new URL(url).hostname);
  } catch {
    return '';
  }
}

/** A site includes its subdomains. */
export function isSameSite(site: string, url: string): boolean {
  if (!site) return false;
  const other = siteOf(url);
  return other === site || other.endsWith(`.${site}`);
}

/**
 * Two URLs with the same key are the same page: the fragment and `www.` do
 * not count, so the apex and www variants are fetched once.
 */
export function pageKeyOf(url: string): string {
  try {
    const parsed = new URL(url);
    parsed.hash = '';
    parsed.hostname = withoutWww(parsed.hostname);
    return parsed.toString();
  } catch {
    return url;
  }
}

function withoutWww(hostname: string): string {
  return hostname.toLowerCase().replace(/^www\./, '');
}
