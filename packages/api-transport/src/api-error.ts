export interface ApiRequestInfo {
  readonly method: string;
  readonly baseUrl: string;
  /** The path below `baseUrl`, including its query string. */
  readonly path: string;
}

/** A non-success HTTP response from the API or its proxy. */
export class ApiError extends Error {
  /** Backend error code when available. A proxy response may omit it. */
  readonly code: string | undefined;

  constructor(
    readonly status: number,
    readonly body: unknown,
    readonly request?: ApiRequestInfo,
  ) {
    super(`API request failed with status ${status}`);
    this.name = 'ApiError';
    this.code = readBackendErrorCode(body);
  }
}

/** A Fetch failure that preserves the browser message used by error reporting. */
export class ApiNetworkError extends Error {
  constructor(
    readonly request: ApiRequestInfo,
    cause: Error,
  ) {
    super(cause.message, { cause });
    this.name = 'ApiNetworkError';
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function isApiNetworkError(error: unknown): error is ApiNetworkError {
  return error instanceof ApiNetworkError;
}

function readBackendErrorCode(body: unknown): string | undefined {
  if (typeof body !== 'object' || body === null || !('code' in body)) {
    return undefined;
  }

  return typeof body.code === 'string' ? body.code : undefined;
}
