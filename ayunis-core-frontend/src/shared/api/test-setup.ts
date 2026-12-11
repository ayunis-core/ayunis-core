import {
  configureApiTransport,
  createApiTransport,
} from '@/shared/api/transport';

configureApiTransport(
  createApiTransport({
    baseUrl: 'http://localhost:3000/api',
    credentials: 'include',
  }),
);
