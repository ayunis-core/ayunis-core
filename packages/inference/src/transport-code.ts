const TRUNCATED_RESPONSE_CODE = 'HPE_INVALID_EOF_STATE';
const TRUNCATED_RESPONSE_REASON = '(Invalid EOF state)';

const CONNECTION_CODES = new Set([
  'ECONNRESET',
  'ECONNREFUSED',
  'ECONNABORTED',
  'ENOTFOUND',
  'EAI_AGAIN',
  'EPIPE',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'ENETDOWN',
  'ENETRESET',
  'ERR_NETWORK',
  'UND_ERR_SOCKET',
  'UND_ERR_CLOSED',
  'UND_ERR_DESTROYED',
  'UND_ERR_CONNECT',
  'UND_ERR_RES_CONTENT_LENGTH_MISMATCH',
  'CERT_HAS_EXPIRED',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'DEPTH_ZERO_SELF_SIGNED_CERT',
  'SELF_SIGNED_CERT_IN_CHAIN',
  'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
  'ERR_TLS_CERT_ALTNAME_INVALID',
  'ERR_TLS_HANDSHAKE_TIMEOUT',
  TRUNCATED_RESPONSE_CODE,
]);

const TIMEOUT_CODES = new Set([
  'ETIMEDOUT',
  'ESOCKETTIMEDOUT',
  'ERR_SOCKET_TIMEOUT',
  'ERR_SOCKET_CONNECTION_TIMEOUT',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_HEADERS_TIMEOUT',
  'UND_ERR_BODY_TIMEOUT',
]);

export interface TransportCodeMatch {
  readonly kind: 'connection' | 'timeout';
  readonly code: string;
}

export function classifyTransportCode(
  node: Record<string, unknown>,
): TransportCodeMatch | undefined {
  const code = readTransportCode(node);
  if (code === undefined) return undefined;
  const normalizedCode = code.toUpperCase();
  if (TIMEOUT_CODES.has(normalizedCode)) return { kind: 'timeout', code };
  if (CONNECTION_CODES.has(normalizedCode)) return { kind: 'connection', code };
  return undefined;
}

function readTransportCode(node: Record<string, unknown>): string | undefined {
  if (typeof node.code === 'string') return node.code;
  return isCodelessTruncatedResponse(node)
    ? TRUNCATED_RESPONSE_CODE
    : undefined;
}

// undici raises HTTPParserError when a response on a non-keep-alive connection
// ends before its body is complete. Up to at least 8.12.4 that error has no
// `code` (client-h1.js looks llhttp's name-keyed ERROR table up by number), so
// llhttp's reason text is the only evidence that separates a truncation from
// other parser failures.
function isCodelessTruncatedResponse(node: Record<string, unknown>): boolean {
  return (
    node.name === 'HTTPParserError' &&
    typeof node.message === 'string' &&
    node.message.endsWith(TRUNCATED_RESPONSE_REASON)
  );
}
