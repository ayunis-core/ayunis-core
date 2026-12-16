import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useFormContext, useWatch } from 'react-hook-form';
import { StartComposer } from '@ayunis/chat/composer';
import { NewChatLayout } from '@ayunis/chat/new-chat';
import { Button } from '@ayunis/ui/components/button';
import { Item } from '@ayunis/ui/components/item';
import type { BotSettings } from '@/pages/admin-settings/chatbots-settings/model/chatbots';
import { previewReply } from '@/pages/admin-settings/chatbots-settings/model/test-chat';

interface PreviewTurn {
  id: string;
  question: string;
  answer: string;
  source?: string;
}

export function Conversation({
  initialQuestion,
}: Readonly<{ initialQuestion?: string }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  const { control, getValues } = useFormContext<BotSettings>();
  const design = useWatch({ control, name: 'design' });
  function reply(question: string): PreviewTurn {
    return {
      id: crypto.randomUUID(),
      question,
      ...previewReply(getValues(), question, t),
    };
  }
  const [turns, setTurns] = useState<PreviewTurn[]>(() =>
    initialQuestion ? [reply(initialQuestion)] : [],
  );
  const [backdrop, setBackdrop] = useState<'idle' | 'exiting' | 'hidden'>(
    initialQuestion ? 'hidden' : 'idle',
  );
  const started = turns.length > 0;
  const suggestions = new Set(
    design.suggestions.map((text) => text.trim()).filter(Boolean),
  );
  function send(question: string) {
    if (!question) return;
    const turn = reply(question);
    if (!started) setBackdrop('exiting');
    setTurns((current) => [...current, turn]);
  }
  return (
    <NewChatLayout
      layout="narrow"
      title={started ? '' : design.welcome}
      starters={[]}
      leading={
        started ? (
          <ChatLog turns={turns} />
        ) : (
          suggestions.size > 0 && (
            <div className="mb-4 flex flex-col items-center">
              {[...suggestions].map((question) => (
                <Button
                  key={question}
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="max-w-full"
                  onClick={() => send(question)}
                >
                  <span className="truncate" title={question}>
                    {question}
                  </span>
                </Button>
              ))}
            </div>
          )
        )
      }
      composer={
        <StartComposer
          config={{ layout: 'narrow' }}
          autoFocus={false}
          placeholder={t('test.ask')}
          busy={false}
          onStart={({ text }, accepted) => {
            send(text.trim());
            accepted();
          }}
          onStop={() => setTurns([])}
        />
      }
      supporting={
        <div className="space-y-1 text-center text-xs text-muted-foreground">
          {design.notice.trim() && (
            <p className="line-clamp-3 wrap-anywhere" title={design.notice}>
              {design.notice}
            </p>
          )}
          <p>{t('design.credit')}</p>
        </div>
      }
      extras={null}
      privacyHint=""
      disclaimer={design.notice}
      isSettling={false}
      backdropPhase={backdrop}
      onBackdropExitComplete={() => setBackdrop('hidden')}
    />
  );
}

function ChatLog({ turns }: Readonly<{ turns: PreviewTurn[] }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [turns]);
  return (
    <div
      ref={log}
      role="log"
      aria-label={t('test.title')}
      className="mb-4 flex max-h-56 flex-col gap-3 overflow-y-auto text-sm wrap-anywhere"
    >
      {turns.map(({ id, question, answer, source }) => (
        <div key={id} className="flex flex-col gap-3">
          <Item variant="muted" size="sm" className="max-w-[85%] self-end">
            {question}
          </Item>
          <div className="space-y-1">
            <p>{answer}</p>
            {source && (
              <p className="text-xs text-muted-foreground">
                {t('test.source', { source })}
              </p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
