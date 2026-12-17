import { ApiNetworkError, type ApiRequestInfo } from './api-error';
import { readResponse } from './read-response';

export interface HttpAuthorization {
  getHeader(): string | Promise<string>;
  refresh?(this: void, rejectedHeader: string): Promise<void>;
  onUnauthorized?(this: void): void;
}

export interface ApiTransportOptions {
  baseUrl: string;
  credentials: 'include' | 'omit';
  authorization?: HttpAuthorization;
}

export interface ApiTransport {
  readonly baseUrl: string;
  readonly credentials: ApiTransportOptions['credentials'];
  fetch(this: void, path: string, init?: RequestInit): Promise<Response>;
  /** Resolves the parsed body; a non-2xx answer rejects with an `ApiError`. */
  request<T>(this: void, path: string, init?: RequestInit): Promise<T>;
}

export function createApiTransport(options: ApiTransportOptions): ApiTransport {
  const { baseUrl, credentials } = options;
  const send = createSender(options);

  return {
    baseUrl,
    credentials,
    fetch: (path, init = {}) =>
      send(describeRequest(baseUrl, path, init), init),
    request: async <T>(path: string, init: RequestInit = {}) => {
      const request = describeRequest(baseUrl, path, init);
      return readResponse<T>(await send(request, init), request);
    },
  };
}

function describeRequest(
  baseUrl: string,
  path: string,
  init: RequestInit,
): ApiRequestInfo {
  return { method: (init.method ?? 'GET').toUpperCase(), baseUrl, path };
}

function createSender({ authorization, credentials }: ApiTransportOptions) {
  return async (
    request: ApiRequestInfo,
    init: RequestInit,
  ): Promise<Response> => {
    if (!authorization) return sendFetch(request, init, credentials);

    init.signal?.throwIfAborted();
    const header = await authorization.getHeader();
    let response = await sendFetch(request, init, credentials, header);
    if (response.status === 401 && authorization.refresh) {
      init.signal?.throwIfAborted();
      await authorization.refresh(header);
      init.signal?.throwIfAborted();
      const refreshedHeader = await authorization.getHeader();
      response = await sendFetch(request, init, credentials, refreshedHeader);
    }
    if (response.status === 401) authorization.onUnauthorized?.();
    return response;
  };
}

async function sendFetch(
  request: ApiRequestInfo,
  init: RequestInit,
  credentials: ApiTransportOptions['credentials'],
  authorizationHeader?: string,
): Promise<Response> {
  const requestInit = { ...init, credentials };
  if (authorizationHeader !== undefined) {
    const headers = new Headers(init.headers);
    headers.set('Authorization', authorizationHeader);
    requestInit.headers = headers;
  }

  try {
    return await fetch(`${request.baseUrl}${request.path}`, requestInit);
  } catch (cause) {
    if (!init.signal?.aborted && cause instanceof TypeError) {
      throw new ApiNetworkError(request, cause);
    }
    throw cause;
  }
}
