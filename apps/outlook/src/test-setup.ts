import {
  configureApiTransport,
  createApiTransport,
} from '@embedded-api/transport';

configureApiTransport(
  createApiTransport({
    baseUrl: 'http://localhost:3000/api',
    credentials: 'include',
  }),
);
