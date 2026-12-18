import { useTranslation } from 'react-i18next';
import {
  OfficeAddinAuthShell,
  type RenderOfficeAddinSession,
} from '@/features/office-sign-in/ui/auth-shell';
import type { OfficeAddinRuntime } from '@/shared/office/runtime';

export function TaskPane({
  runtime,
  children,
}: Readonly<{
  runtime: OfficeAddinRuntime;
  children: RenderOfficeAddinSession;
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
