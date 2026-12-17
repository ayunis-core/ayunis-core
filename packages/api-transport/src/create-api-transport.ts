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

function createFetch({
  baseUrl,
  credentials,
  authorization,
}: ApiTransportOptions): ApiTransport['fetch'] {
  if (!authorization) {
    return (path, init) => fetch(`${baseUrl}${path}`, { ...init, credentials });
  }

  const send = (path: string, init: RequestInit, header?: string) => {
    const headers = new Headers(init.headers);
    if (header !== undefined) headers.set('Authorization', header);
    return fetch(`${baseUrl}${path}`, { ...init, credentials, headers });
  };

  return async (path, init = {}) => {
    const header = await authorization.getHeader();
    let response = await send(path, init, header);
    if (response.status === 401 && authorization.refresh) {
      await authorization.refresh(header);
      response = await send(path, init, await authorization.getHeader());
    }
    if (response.status === 401) authorization.onUnauthorized?.();
    return response;
  };
}

export function createApiTransport(options: ApiTransportOptions): ApiTransport {
  const { baseUrl, credentials } = options;
  const send = createFetch(options);
  return {
    baseUrl,
    credentials,
    fetch: send,
    request: async <T>(path: string, init?: RequestInit) =>
      readResponse<T>(await send(path, init)),
  };
}
