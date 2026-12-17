import type { ApiTransport } from '@ayunis/api-transport';
export {
  ApiError,
  createApiTransport,
  isApiError,
  type ApiTransport,
} from '@ayunis/api-transport';

let configuredTransport: ApiTransport | undefined;

export function configureApiTransport(transport: ApiTransport): void {
  configuredTransport = transport;
}

export function getApiTransport(): ApiTransport {
  if (!configuredTransport)
    throw new Error('Configure the API transport before making requests');
  return configuredTransport;
}

export function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  return getApiTransport().fetch(path, init);
}

export function releaseApiTransport(transport: ApiTransport): void {
  if (configuredTransport === transport) configuredTransport = undefined;
}
