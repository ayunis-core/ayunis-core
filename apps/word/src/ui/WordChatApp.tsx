import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SurfaceScope, type MeResponseDto } from '@ayunis/api-client/schemas';
import { CompactChat } from '@ayunis/chat/surface';
import type { OfficeAddinSession } from '@ayunis/office-addin/session';
import { Button } from '@ayunis/ui/components/button';
import { Toaster } from '@ayunis/ui/components/sonner';
import { createWordDocumentTools } from '@/document-context/word-client-tools';
import type { WordReadDependencies } from '@/document-context/read-document';
import { wordProposalToolCards } from '@/document-proposal/tool-cards';
import { WordPaneFrame } from '@/ui/WordPaneFrame';

const starterKeys = ['draftLetter', 'outlineReport', 'simplifyText'] as const;

export function WordChatApp({
  user,
  session,
  sessionKey,
}: Readonly<{
  user: MeResponseDto;
  session: OfficeAddinSession;
  sessionKey: string;
}>) {
  const { t } = useTranslation('word');
  if (!user.scopes.includes(SurfaceScope.chat)) {
    return (
      <main className="space-y-3 p-4">
        <p role="alert">{t('frame.chatUnavailable')}</p>
        <Button onClick={() => void session.signOut().catch(() => undefined)}>
          {t('frame.signOut')}
        </Button>
      </main>
    );
  }
  return (
    <>
      <Toaster />
      <WordSignedInChat session={session} sessionKey={sessionKey} />
    </>
  );
}

function WordSignedInChat({
  session,
  sessionKey,
}: Readonly<{ session: OfficeAddinSession; sessionKey: string }>) {
  const { t } = useTranslation('word');
  const [{ clientTools, snapshots }] = useState(createWordDocumentTools);
  useEffect(() => snapshots.clear, [snapshots]);
  return (
    <CompactChat<WordReadDependencies, string | undefined>
      session={{
        key: sessionKey,
        fetch: session.transport.fetch,
        onEnd: session.onEnd,
        signOut: session.signOut,
      }}
      content={{
        greeting: { title: t('newChat.greeting') },
        starterPrompts: starterKeys.map((key) => ({
          label: t(`newChat.starters.${key}.label`),
          prompt: t(`newChat.starters.${key}.prompt`),
        })),
      }}
      onSessionEnd={snapshots.clear}
      frame={(props) => (
        <WordPaneFrame
          {...props}
          renderScreen={() =>
            props.renderScreen({
              clientTools,
              toolCards: wordProposalToolCards,
            })
          }
        />
      )}
    />
  );
}
