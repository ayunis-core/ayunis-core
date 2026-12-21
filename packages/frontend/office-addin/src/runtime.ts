import type { i18n } from 'i18next';
import { configureApiTransport } from '@ayunis/api-client/transport';
import { applyOfficeAddinLanguage } from './language';
import {
  officeDialogAvailable,
  officeDisplayLanguage,
  officeReady,
} from './office';
import { createOfficeAddinSession, type OfficeAddinSession } from './session';
import {
  createOfficeSignInDialog,
  type OfficeSignInDialogConfig,
  type OpenOfficeSignInDialog,
} from './sign-in-dialog';

export type OfficeAddinRuntimeConfig = OfficeSignInDialogConfig & {
  apiBaseUrl: string;
  refreshTokenKey: string;
  createI18n: (displayLanguage: string) => i18n;
};

export type OfficeAddinRuntime = {
  session: OfficeAddinSession;
  i18n: i18n;
  officeAvailable: () => Promise<boolean>;
  openSignInDialog: OpenOfficeSignInDialog;
};

export function createOfficeAddinRuntime(
  config: OfficeAddinRuntimeConfig,
): OfficeAddinRuntime {
  const session = createOfficeAddinSession({
    baseUrl: config.apiBaseUrl,
    refreshTokenKey: config.refreshTokenKey,
  });
  configureApiTransport(session.transport);
  const i18n = config.createI18n(officeDisplayLanguage());
  synchronizeLanguage(i18n);
  return {
    session,
    i18n,
    officeAvailable: officeDialogAvailable,
    openSignInDialog: createOfficeSignInDialog({
      client: config.client,
      loginPath: config.loginPath,
    }),
  };
}

function synchronizeLanguage(instance: i18n): void {
  void officeReady().then(
    () => applyOfficeAddinLanguage(instance, officeDisplayLanguage()),
    () => undefined,
  );
}
