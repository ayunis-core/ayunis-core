import { Agent as HttpAgent } from 'node:http';
import { Agent as HttpsAgent } from 'node:https';
import axios from 'axios';
import type { AxiosRequestConfig } from 'axios';
import { ayunisInferenceConfig } from 'src/config/ayunis-inference.config';
import { toSlimTransportError } from 'src/common/clients/slim-transport-error';
import { withValidationErrorTypes } from './validation-error-types';

const ayunisInferenceAxios = axios.create({
  // The service gives its backends 60 s by default (EMBED_TIMEOUT_SECONDS,
  // ANONYMIZE_TIMEOUT_SECONDS) and then answers 504; the headroom lets that
  // classified answer arrive before our own deadline fires.
  timeout: 70_000,
  // Reports our own deadline as ETIMEDOUT instead of ECONNABORTED, which the
  // transport classifier would read as a connection failure (AYC-654).
  transitional: { clarifyTimeoutError: true },
  // The service runs on uvicorn, which drops a connection after 5 s idle
  // without a Keep-Alive hint; expiring idle sockets earlier avoids sending a
  // request on a socket the server is closing (AYC-1171).
  httpAgent: new HttpAgent({ keepAlive: true, timeout: 4_000 }),
  httpsAgent: new HttpsAgent({ keepAlive: true, timeout: 4_000 }),
  headers: {
    'Content-Type': 'application/json',
  },
});

ayunisInferenceAxios.interceptors.response.use(undefined, (error: unknown) =>
  Promise.reject(withValidationErrorTypes(toSlimTransportError(error), error)),
);

export const ayunisInferenceAxiosInstance = async <T = unknown>(
  config: AxiosRequestConfig,
  options?: AxiosRequestConfig,
): Promise<T> => {
  const { baseURL, authToken } = ayunisInferenceConfig();
  const response = await ayunisInferenceAxios({
    ...config,
    ...options,
    baseURL,
    headers: {
      ...config.headers,
      ...options?.headers,
      Authorization: `Bearer ${authToken}`,
    },
  });
  return response.data as T;
};

export default ayunisInferenceAxiosInstance;
