import net from 'node:net';

/** RFC 9110 token characters, which header names consist of. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
/** Visible characters, spaces and tabs; no CR, LF, NUL or other controls. */
const HEADER_VALUE = /^[\t\x20-\x7e\x80-\xff]*$/;

/**
 * Headers the MCP client sets itself. They take precedence over configured
 * headers of the same name, which are therefore left out.
 */
const CLIENT_HEADERS = new Set([
  'accept',
  'content-type',
  'last-event-id',
  'mcp-method',
  'mcp-name',
  'mcp-protocol-version',
  'mcp-session-id',
]);

/**
 * The URL of a remote MCP server: absolute HTTP(S), no user information, no
 * fragment, and HTTPS unless the host is loopback. Throws the reason when
 * the URL is not allowed.
 */
export function validateRemoteUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch (error) {
    throw new Error(`"url" is not an absolute URL: ${raw.slice(0, 200)}`, {
      cause: error,
    });
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error('"url" must use https.');
  }
  if (url.username !== '' || url.password !== '') {
    throw new Error('"url" must not contain user information.');
  }
  if (raw.includes('#')) {
    throw new Error('"url" must not contain a fragment.');
  }
  if (url.protocol === 'http:' && !isLoopback(url.hostname)) {
    throw new Error(
      '"url" must use https unless the host is localhost or a loopback address.',
    );
  }
  return url;
}

function isLoopback(hostname: string): boolean {
  if (hostname === 'localhost') return true;
  const address = hostname.replace(/^\[(.*)\]$/, '$1');
  if (net.isIPv4(address)) return address.startsWith('127.');
  return net.isIPv6(address) && address === '::1';
}

/**
 * Literal headers for a remote server. Names must be valid and unique
 * regardless of case; headers the MCP client sets itself are left out.
 * Throws the reason when the headers are invalid.
 */
export function validateHeaders(
  headers: Readonly<Record<string, string>>,
): Record<string, string> {
  const seen = new Set<string>();
  const result: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    const lower = name.toLowerCase();
    if (!HEADER_NAME.test(name)) {
      throw new Error(
        `"headers" contains an invalid header name: ${name.slice(0, 100)}`,
      );
    }
    if (!HEADER_VALUE.test(value)) {
      throw new Error(`"headers" contains an invalid value for ${name}.`);
    }
    if (seen.has(lower)) {
      throw new Error(`"headers" contains ${name} more than once.`);
    }
    seen.add(lower);
    if (!CLIENT_HEADERS.has(lower)) result[name] = value;
  }
  return result;
}
