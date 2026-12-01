import { SessionHandoffRequestDtoClient } from '@ayunis/api-client/schemas';

export const wordAuthConfig = {
  client: SessionHandoffRequestDtoClient.word,
  loginPath: '/word/login',
  refreshTokenKey: 'ayunis.word.refreshToken',
  apiBaseUrl: import.meta.env.PROD
    ? '/api'
    : (import.meta.env.VITE_API_BASE_URL ?? '/api'),
};
