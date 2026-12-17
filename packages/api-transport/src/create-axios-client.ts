import axios, {
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from 'axios';
import type {
  ApiTransportOptions,
  HttpAuthorization,
} from './create-api-transport';

type AuthorizationRetryConfig = InternalAxiosRequestConfig & {
  authorizationRetried?: boolean;
};

function refreshAxiosAuthorization(
  client: AxiosInstance,
  refresh: NonNullable<HttpAuthorization['refresh']>,
  onUnauthorized: HttpAuthorization['onUnauthorized'],
) {
  client.interceptors.response.use(undefined, async (error: unknown) => {
    if (!axios.isAxiosError(error) || error.response?.status !== 401) {
      throw error;
    }
    const config: AuthorizationRetryConfig | undefined = error.config;
    const rejected = config?.headers.get('Authorization');
    if (
      !config ||
      config.authorizationRetried ||
      typeof rejected !== 'string'
    ) {
      onUnauthorized?.();
      throw error;
    }
    await refresh(rejected);
    const retry: AuthorizationRetryConfig = {
      ...config,
      authorizationRetried: true,
    };
    return client(retry);
  });
}

export function createAxiosClient(options: ApiTransportOptions): AxiosInstance {
  const { baseUrl, credentials, authorization } = options;
  const client = axios.create({
    baseURL: baseUrl,
    withCredentials: credentials === 'include',
    // Nest expects array params as repeated keys, without brackets.
    paramsSerializer: { indexes: null },
  });

  if (credentials === 'omit' || authorization) {
    client.interceptors.request.use(async (config) => {
      if (credentials === 'omit') {
        // XHR sends same-origin cookies regardless of withCredentials.
        config.adapter = 'fetch';
        config.withCredentials = false;
      }
      if (authorization)
        config.headers.set('Authorization', await authorization.getHeader());
      return config;
    });
  }
  if (authorization?.refresh) {
    refreshAxiosAuthorization(
      client,
      authorization.refresh,
      authorization.onUnauthorized,
    );
  }

  return client;
}
