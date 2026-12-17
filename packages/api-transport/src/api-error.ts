export class ApiError extends Error {
  readonly status: number;
  /** The backend's error code, e.g. `THREAD_NOT_FOUND`; absent when a proxy answered. */
  readonly code: string | undefined;
  readonly body: unknown;

  constructor(status: number, body: unknown) {
    super(`API request failed with status ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
    this.code = errorCode(body);
  }
}

function errorCode(body: unknown): string | undefined {
  if (typeof body !== 'object' || body === null || !('code' in body))
    return undefined;
  return typeof body.code === 'string' ? body.code : undefined;
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}
