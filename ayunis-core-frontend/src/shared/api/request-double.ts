export interface RequestDoubleConfig {
  readonly method: string;
  /** The path without its query string. */
  readonly url: string;
  readonly params?: Partial<Record<string, string | string[]>>;
  /** A JSON body parsed back to its value; any other body as sent. */
  readonly data?: unknown;
  readonly headers?: HeadersInit;
  readonly signal?: AbortSignal;
}

function queryParams(query: string): RequestDoubleConfig['params'] {
  const params: Partial<Record<string, string | string[]>> = {};
  for (const [key, value] of new URLSearchParams(query)) {
    const seen = params[key];
    if (seen === undefined) params[key] = value;
    else params[key] = [...(Array.isArray(seen) ? seen : [seen]), value];
  }
  return params;
}

/**
 * Lets a test replace `apiRequest` with a double that receives each generated
 * request as one `{ method, url, params, data }` object.
 */
export function requestDouble(
  double: (config: RequestDoubleConfig) => unknown,
) {
  return (path: string, init: RequestInit = {}): unknown => {
    const [url, query] = path.split('?');
    const { body, headers, signal } = init;
    return double({
      method: (init.method ?? 'GET').toUpperCase(),
      url,
      ...(query ? { params: queryParams(query) } : {}),
      ...(body === undefined || body === null
        ? {}
        : {
            data:
              typeof body === 'string' ? (JSON.parse(body) as unknown) : body,
          }),
      ...(headers ? { headers } : {}),
      ...(signal ? { signal } : {}),
    });
  };
}
