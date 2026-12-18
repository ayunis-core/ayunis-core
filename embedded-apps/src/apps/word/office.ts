import type { OfficeAddinRuntimeConfig } from '@/shared/office/runtime';
import { wordAuthConfig } from './config';
import { createWordI18n } from './i18n';
export const officeConfig = {
  ...wordAuthConfig,
  createI18n: createWordI18n,
} satisfies OfficeAddinRuntimeConfig;
