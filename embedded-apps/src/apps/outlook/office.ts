import type { OfficeAddinRuntimeConfig } from '@/shared/office/runtime';
import {
  OUTLOOK_CLIENT,
  OUTLOOK_LOGIN_PATH,
  OUTLOOK_REFRESH_TOKEN_KEY,
  paneApiBaseUrl,
} from '@/features/outlook-mail/api/config';
import { createOutlookI18n } from '@/apps/outlook/i18n';
export const officeConfig = {
  apiBaseUrl: paneApiBaseUrl,
  client: OUTLOOK_CLIENT,
  loginPath: OUTLOOK_LOGIN_PATH,
  refreshTokenKey: OUTLOOK_REFRESH_TOKEN_KEY,
  createI18n: createOutlookI18n,
} satisfies OfficeAddinRuntimeConfig;
