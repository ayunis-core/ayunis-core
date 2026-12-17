import type { AxiosInstance } from 'axios';
import {
  createApiTransport as createFetchTransport,
  type ApiTransport as FetchTransport,
  type ApiTransportOptions,
} from '@ayunis/api-transport';
import { createAxiosClient } from '@ayunis/api-transport/axios';

export type ApiTransport = FetchTransport & { readonly axios: AxiosInstance };

export function createApiTransport(options: ApiTransportOptions): ApiTransport {
  return {
    ...createFetchTransport(options),
    axios: createAxiosClient(options),
  };
}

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
