import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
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

afterEach(cleanup);
