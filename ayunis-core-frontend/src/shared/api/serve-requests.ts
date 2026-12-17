import {
  ApiError,
  configureApiTransport,
  getApiTransport,
} from '@/shared/api/transport';

export interface ServedRequest {
  readonly method: string;
  /** The path without its query string. */
  readonly url: string;
  readonly params: Partial<Record<string, string>>;
  /** The body as sent: a JSON string, a `FormData`, or `undefined`. */
  readonly data: unknown;
  readonly signal?: AbortSignal | null;
}

export function notServed(request: ServedRequest): ApiError {
  const error = new ApiError(404, { code: 'NOT_FOUND' });
  error.message = `Not served: ${request.method} ${request.url}`;
  return error;
}

/** Answers the generated client's requests on the configured API transport. */
export function serveRequests(
  answer: (request: ServedRequest) => unknown,
): void {
  configureApiTransport({
    ...getApiTransport(),
    request: async <T>(path: string, init: RequestInit = {}) => {
      const [url, query = ''] = path.split('?');
      return (await answer({
        method: (init.method ?? 'GET').toUpperCase(),
        url,
        params: Object.fromEntries(new URLSearchParams(query)),
        data: init.body ?? undefined,
        signal: init.signal,
      })) as T;
    },
  });
}
