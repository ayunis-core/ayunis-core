import {
  json,
  urlencoded,
  type OptionsJson,
  type OptionsUrlencoded,
} from 'body-parser';
import type { IncomingMessage } from 'node:http';
import type { RequestHandler } from 'express';

export const MALFORMED_JSON_BODY = 'MALFORMED_JSON_BODY';
export const UNDECODABLE_REQUEST_BODY = 'UNDECODABLE_REQUEST_BODY';

// Tag before next(error): Express instrumentation records the error there.
// Preserve the error instance so Nest still maps it to its HTTP status.
export function jsonBodyParser(options: OptionsJson): RequestHandler {
  const parse = json(options);
  return function classifyingJsonParser(req, res, next) {
    parse(req, res, (error?: unknown) =>
      next(tagMalformedJsonBody(tagUndecodableRequestBody(error, req))),
    );
  };
}

export function urlencodedBodyParser(
  options: OptionsUrlencoded,
): RequestHandler {
  const parse = urlencoded(options);
  return function classifyingUrlencodedParser(req, res, next) {
    parse(req, res, (error?: unknown) =>
      next(tagUndecodableRequestBody(error, req)),
    );
  };
}

export function tagMalformedJsonBody<T>(error: T): T {
  if (isHttpError(error, 400) && error.type === 'entity.parse.failed') {
    Object.assign(error, { code: MALFORMED_JSON_BODY });
  }
  return error;
}

export function tagUndecodableRequestBody<T>(
  error: T,
  req: Pick<IncomingMessage, 'headers'>,
): T {
  if (
    isUnsupportedContentEncoding(error) ||
    isDecompressionFailure(error, req)
  ) {
    Object.assign(error, { code: UNDECODABLE_REQUEST_BODY });
  }
  return error;
}

function isUnsupportedContentEncoding(error: unknown): error is Error {
  return isHttpError(error, 415) && error.type === 'encoding.unsupported';
}

// body-parser forwards a zlib stream error as-is with status 400; zlib errors
// carry a numeric errno, while raw-body's own read failures carry a `type`.
// Only a request with a Content-Encoding is read through a zlib stream.
function isDecompressionFailure(
  error: unknown,
  req: Pick<IncomingMessage, 'headers'>,
): error is Error {
  const encoding = req.headers['content-encoding']?.toLowerCase();
  return (
    encoding !== undefined &&
    encoding !== 'identity' &&
    isHttpError(error, 400) &&
    error.type === undefined &&
    typeof error.errno === 'number'
  );
}

function isHttpError(
  error: unknown,
  status: number,
): error is Error & { type?: unknown; errno?: unknown } {
  return error instanceof Error && 'status' in error && error.status === status;
}
