import type { OfficeAddinRuntimeConfig } from '@/shared/office/runtime';
import {
  EXCEL_CLIENT,
  EXCEL_LOGIN_PATH,
  EXCEL_REFRESH_TOKEN_KEY,
  paneApiBaseUrl,
} from './api/config';
import { createExcelI18n } from './lib/i18n';
export const officeConfig = {
  apiBaseUrl: paneApiBaseUrl,
  client: EXCEL_CLIENT,
  loginPath: EXCEL_LOGIN_PATH,
  refreshTokenKey: EXCEL_REFRESH_TOKEN_KEY,
  createI18n: createExcelI18n,
} satisfies OfficeAddinRuntimeConfig;
