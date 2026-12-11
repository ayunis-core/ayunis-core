import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { OfficeAddinAuthShell } from '@/features/office-sign-in/ui/auth-shell';
import type { OfficeAddinRuntime } from '@/shared/office/runtime';
import brandFullLight from '@/shared/office/brand-full-light.svg';
import {
  checkWordHostSupport,
  type WordHostSupport,
} from '@/features/word-document/host/word-host-support';
import { WordChatApp } from '@/apps/word/ui/WordChatApp';

export function WordTaskPane({
  runtime,
}: Readonly<{ runtime: OfficeAddinRuntime }>) {
  const { t } = useTranslation('word');
  const [support, setSupport] = useState<WordHostSupport>();
  useEffect(() => {
    let active = true;
    void checkWordHostSupport().then((result) => {
      if (active) setSupport(result);
    });
    return () => {
      active = false;
    };
  }, []);

  if (support !== 'supported') return <WordHostStatus support={support} />;

  return (
    <OfficeAddinAuthShell
      runtime={runtime}
      testIdPrefix="word-pane"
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
          hostRequired: t('pane.error.hostRequired'),
        },
      }}
    >
      {(user, session, sessionKey) => (
        <WordChatApp user={user} session={session} sessionKey={sessionKey} />
      )}
    </OfficeAddinAuthShell>
  );
}

function WordHostStatus({
  support,
}: Readonly<{ support?: Exclude<WordHostSupport, 'supported'> }>) {
  const { t } = useTranslation('word');
  return (
    <main className="flex min-h-full flex-col items-center gap-6 px-6 py-10 text-center">
      <img src={brandFullLight} alt="Ayunis Core" className="h-9" />
      {support ? (
        <p
          role="alert"
          data-testid="word-host-error"
          className="text-sm text-destructive"
        >
          {t(`pane.error.${support}`)}
        </p>
      ) : (
        <p role="status" className="text-sm text-muted-foreground">
          {t('pane.loading')}
        </p>
      )}
    </main>
  );
}
