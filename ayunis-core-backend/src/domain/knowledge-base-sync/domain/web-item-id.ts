/**
 * A page's or PDF's identity: its URL without scheme, `www.`, trailing
 * slash and fragment. The crawler lists a page under the URL it was served
 * from but reports a failure under the URL as linked, so the redirects
 * sites commonly answer (to https, to or from `www.`, to a trailing slash)
 * must not make a failed page look like a different one, whose document
 * would then be removed. The crawler's `pageKeyOf` keeps scheme and trailing
 * slash, as it tells which URLs are still to be fetched.
 */
export function webItemId(url: string): string {
  const parsed = new URL(url);
  const host = parsed.host.toLowerCase().replace(/^www\./, '');
  const path = parsed.pathname.endsWith('/')
    ? parsed.pathname.slice(0, -1)
    : parsed.pathname;
  return `${host}${path}${parsed.search}`;
}
