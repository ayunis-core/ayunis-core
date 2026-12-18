// Legacy and local clients must share configuration throughout the import migration.
export {
  configureApiTransport,
  getApiTransport,
  apiFetch,
} from '@ayunis/api-client/transport';
export { createApiTransport, type ApiTransport } from '@ayunis/api-transport';
