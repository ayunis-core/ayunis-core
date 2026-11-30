import type { ReactNode } from 'react';
import type { MeResponseDto } from '@ayunis/api-client/schemas';
import { useTranslation } from 'react-i18next';
import { OfficeAddinAuthShell } from '@ayunis/office-addin/auth-shell';
import type { OfficeAddinRuntime } from '@ayunis/office-addin/runtime';
import type { OfficeAddinSession } from '@ayunis/office-addin/session';

export function TaskPane({
  runtime,
  children,
}: Readonly<{
  runtime: OfficeAddinRuntime;
  children: (user: MeResponseDto, session: OfficeAddinSession) => ReactNode;
}>) {
  const { t } = useTranslation();
  return (
    <OfficeAddinAuthShell
      runtime={runtime}
      testIdPrefix="outlook-pane"
      copy={{
        loading: t('pane.loading'),
        description: t('pane.description'),
        signIn: t('pane.signIn'),
        signingIn: t('pane.signingIn'),
        switchAccount: t('pane.switchAccount'),
        dialogClosed: t('pane.dialogClosed'),
        errors: {
          signInFailed: t('pane.error.signInFailed'),
          sessionExpired: t('pane.error.sessionExpired'),
          unreachable: t('pane.error.unreachable'),
          hostRequired: t('pane.error.outlookRequired'),
        },
      }}
    >
      {children}
    </OfficeAddinAuthShell>
  );
}
