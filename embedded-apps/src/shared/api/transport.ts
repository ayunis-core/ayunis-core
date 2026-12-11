// Legacy Office startup owns configuration until embedded-apps replaces it.
export {
  configureApiTransport,
  getApiTransport,
  apiFetch,
} from '@ayunis/api-client/transport';
export {
  createApiTransport,
  type ApiTransport,
} from '@ayunis/api-transport';
