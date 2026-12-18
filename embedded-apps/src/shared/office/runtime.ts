import type { i18n } from 'i18next';
import {
  configureApiTransport,
  releaseApiTransport,
} from '@/shared/api/transport';
import { applyOfficeAddinLanguage } from '@/shared/office/language';
import {
  officeDialogAvailable,
  officeDisplayLanguage,
  officeReady,
} from '@/shared/office/office';
import {
  createOfficeAddinSession,
  type OfficeAddinSession,
} from '@/shared/office/session';
import {
  createOfficeSignInDialog,
  type OfficeSignInDialogConfig,
  type OpenOfficeSignInDialog,
} from '@/shared/office/sign-in-dialog';

export type OfficeAddinRuntimeConfig = OfficeSignInDialogConfig & {
  apiBaseUrl: string;
  refreshTokenKey: string;
  createI18n: (displayLanguage: string) => i18n;
};

export type OfficeAddinRuntime = {
  dispose(): void;
  session: OfficeAddinSession;
  i18n: i18n;
  officeAvailable: () => Promise<boolean>;
  openSignInDialog: OpenOfficeSignInDialog;
};

export function createOfficeAddinRuntime(
  config: OfficeAddinRuntimeConfig,
): OfficeAddinRuntime {
  const i18n = config.createI18n(officeDisplayLanguage());
  const openSignInDialog = createOfficeSignInDialog({
    client: config.client,
    loginPath: config.loginPath,
  });
  const session = createOfficeAddinSession({
    baseUrl: config.apiBaseUrl,
    refreshTokenKey: config.refreshTokenKey,
  });
  configureApiTransport(session.transport);
  synchronizeLanguage(i18n);
  return {
    dispose() {
      session.dispose?.();
      releaseApiTransport(session.transport);
    },
    session,
    i18n,
    officeAvailable: officeDialogAvailable,
    openSignInDialog,
  };
}

function synchronizeLanguage(instance: i18n): void {
  void officeReady().then(
    () => applyOfficeAddinLanguage(instance, officeDisplayLanguage()),
    () => undefined,
  );
}
