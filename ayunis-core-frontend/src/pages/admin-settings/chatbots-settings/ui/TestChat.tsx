import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useFormContext, useWatch } from 'react-hook-form';
import { NewChatLayout } from '@ayunis/chat/new-chat';
import { Item } from '@ayunis/ui/components/item';
import type { BotSettings } from '@/pages/admin-settings/chatbots-settings/model/chatbots';
import { VisitorComposer } from './VisitorComposer';
import type { PreviewTurn } from '@/pages/admin-settings/chatbots-settings/model/useChatSessions';
import { useSetupProgress } from '@/pages/admin-settings/chatbots-settings/model/setup-progress';
import { previewReply } from '@/pages/admin-settings/chatbots-settings/model/test-chat';

export function Conversation({
  initialQuestion,
  initialTurns,
  onTurns,
}: Readonly<{
  initialQuestion?: string;
  initialTurns?: PreviewTurn[];
  onTurns: (turns: PreviewTurn[]) => void;
}>) {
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
  const [turns, setTurns] = useState<PreviewTurn[]>(
    () => initialTurns ?? (initialQuestion ? [reply(initialQuestion)] : []),
  );
  useEffect(() => {
    if (turns.length) onTurns(turns);
  }, [turns, onTurns]);
  const [backdrop, setBackdrop] = useState<'idle' | 'exiting' | 'hidden'>(
    initialQuestion || initialTurns ? 'hidden' : 'idle',
  );
  const [thinking, setThinking] = useState(Boolean(initialQuestion));
  useEffect(() => {
    if (!thinking) return;
    const timer = setTimeout(() => setThinking(false), 1400);
    return () => clearTimeout(timer);
  }, [thinking, turns.length]);
  const started = turns.length > 0;
  const { markTested } = useSetupProgress();
  function send(question: string) {
    if (!question || thinking) return;
    markTested();
    const turn = reply(question);
    if (!started) setBackdrop('exiting');
    setTurns((current) => [...current, turn]);
    setThinking(true);
  }
  return (
    <NewChatLayout
      layout="narrow"
      title={design.welcome}
      starters={[]}
      leading={started ? <ChatLog turns={turns} thinking={thinking} /> : null}
      composer={
        <VisitorComposer
          placeholder={
            design.placeholder.trim() || t('design.defaultPlaceholder')
          }
          busy={thinking}
          onAsk={send}
        />
      }
      supporting={null}
      extras={null}
      privacyHint=""
      disclaimer=""
      isSettling={started}
      backdropPhase={backdrop}
      onBackdropExitComplete={() => setBackdrop('hidden')}
    />
  );
}

function ChatLog({
  turns,
  thinking,
}: Readonly<{ turns: PreviewTurn[]; thinking: boolean }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [turns, thinking]);
  return (
    <div
      ref={log}
      role="log"
      aria-label={t('test.title')}
      className="mb-4 flex max-h-56 flex-col gap-3 overflow-y-auto text-sm wrap-anywhere"
    >
      {turns.map(({ id, question, answer, source }, index) => (
        <div key={id} className="flex flex-col gap-3">
          <Item variant="muted" size="sm" className="max-w-[85%] self-end">
            {question}
          </Item>
          {!(thinking && index === turns.length - 1) && (
            <div className="animate-in space-y-1 duration-500 fade-in-0">
              <p>{answer}</p>
              {source && (
                <p className="text-xs text-muted-foreground">
                  {t('test.source', { source })}
                </p>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
