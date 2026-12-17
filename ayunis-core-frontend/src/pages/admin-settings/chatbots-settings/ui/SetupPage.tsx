import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Check, X } from 'lucide-react';
import { StartComposer, type StartComposerHandle } from '@ayunis/chat/composer';
import { NewChatBackdrop, OnboardingChapter } from '@ayunis/chat/new-chat';
import { AskUserCard, ToolCallResultContext } from '@ayunis/chat/tool-cards';
import { Button } from '@ayunis/ui/components/button';
import { Item } from '@ayunis/ui/components/item';
import AppLayout from '@/layouts/app-layout';
import ContentAreaHeader from '@/widgets/content-area-header/ui/ContentAreaHeader';
import {
  newChatbot,
  type Chatbot,
} from '@/pages/admin-settings/chatbots-settings/model/chatbots';
import {
  draftOf,
  sayOnly,
  type Reply,
  type StepId,
} from '@/pages/admin-settings/chatbots-settings/model/setup-flow';
import {
  useSetupFlow,
  type SetupFlow,
  type Turn,
} from '@/pages/admin-settings/chatbots-settings/model/useSetupFlow';
import { DiscardSetup } from './DraftReview';
import { SetupSummary } from './SetupWidgets';

interface SetupPageProps {
  onCreate: (draft: Chatbot, preview?: boolean) => void;
  onClose: () => void;
}

export function SetupPage({ onCreate, onClose }: Readonly<SetupPageProps>) {
  const { t } = useTranslation('admin-settings-chatbots');
  const { t: layout } = useTranslation('admin-settings-layout');
  const flow = useSetupFlow();
  const [intro, setIntro] = useState(true);
  const [draft, setDraft] = useState<Chatbot>();
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    if (!intro) return;
    const timer = setTimeout(() => setIntro(false), 3600);
    return () => clearTimeout(timer);
  }, [intro]);
  useEffect(() => {
    if (!draft) return;
    const timer = setTimeout(() => onCreate(draft, true), 3400);
    return () => clearTimeout(timer);
  }, [draft, onCreate]);
  return (
    <AppLayout>
      <div className="absolute inset-0 isolate flex flex-col overflow-hidden">
        <div className="z-10 mb-1.5 w-full shrink-0 bg-background px-3 pt-2">
          <ContentAreaHeader
            breadcrumbs={[
              {
                label: layout('layout.chatbots'),
                href: '/admin-settings/chatbots',
              },
              { label: t('wizard.top') },
            ]}
            action={
              !draft && (
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      onCreate(newChatbot({ name: '', task: '', website: '' }))
                    }
                    data-testid="bot-open-editor"
                  >
                    {t('setup.editor')}
                    <ArrowRight />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      flow.started ? setConfirm(true) : onClose()
                    }
                    data-testid="setup-close"
                  >
                    <X />
                    {t('close')}
                  </Button>
                </>
              )
            }
          />
        </div>
        <div className="@container relative min-h-0 flex-1 overflow-hidden">
          <NewChatBackdrop />
          <SetupStage
            flow={flow}
            intro={intro}
            draft={draft}
            onIntroDone={() => setIntro(false)}
            onDraft={setDraft}
            onDone={() => draft && onCreate(draft, true)}
          />
        </div>
      </div>
      <DiscardSetup
        open={confirm}
        onOpenChange={setConfirm}
        onDiscard={onClose}
      />
    </AppLayout>
  );
}

function SetupStage({
  flow,
  intro,
  draft,
  onIntroDone,
  onDraft,
  onDone,
}: Readonly<{
  flow: SetupFlow;
  intro: boolean;
  draft?: Chatbot;
  onIntroDone: () => void;
  onDraft: (draft: Chatbot) => void;
  onDone: () => void;
}>) {
  const { t } = useTranslation('admin-settings-chatbots');
  if (intro) {
    return (
      <OnboardingChapter
        lead={t('wizard.chapter.lead')}
        highlight={t('wizard.chapter.highlight')}
        onContinue={onIntroDone}
      />
    );
  }
  if (draft) {
    return (
      <OnboardingChapter
        lead={t('wizard.chapter.done', { name: draft.name })}
        highlight={t('wizard.chapter.doneHighlight')}
        onContinue={onDone}
      />
    );
  }
  return <SetupChat flow={flow} onDraft={onDraft} />;
}

function SetupChat({
  flow,
  onDraft,
}: Readonly<{ flow: SetupFlow; onDraft: (draft: Chatbot) => void }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  const thread = useRef<HTMLDivElement>(null);
  const composer = useRef<StartComposerHandle>(null);
  const asking = !flow.thinking && !quiet.includes(flow.current);
  useEffect(() => {
    thread.current?.scrollTo({ top: thread.current.scrollHeight });
  }, [flow.turns.length, flow.thinking, flow.rejected]);
  return (
    <ToolCallResultContext.Provider
      value={{
        canSubmit: true,
        submit: (_, result) => {
          const sent = JSON.parse(result) as { answers: Reply[] };
          flow.answer(sent.answers[0]);
        },
      }}
    >
      <div className="relative flex h-full flex-col">
        <div ref={thread} className="min-h-0 flex-1 overflow-y-auto">
          <div
            role="log"
            className="mx-auto flex max-w-2xl flex-col gap-6 px-2 py-6 text-sm"
          >
            {flow.turns.map((turn, index) => (
              <SetupTurn
                key={turn.step}
                turn={turn}
                flow={flow}
                last={index === flow.turns.length - 1}
                onCreate={() => onDraft(draftOf(flow.answers, t))}
              />
            ))}
            {flow.rejected && <p>{t('wizard.limitRequired')}</p>}
          </div>
        </div>
        <div className="mx-auto w-full max-w-2xl px-2 pb-2">
          <StartComposer
            ref={composer}
            config={{ layout: 'page' }}
            busy={flow.thinking}
            modelPicker={false}
            voiceInput={false}
            placeholder={t('wizard.reply')}
            onStop={() => undefined}
            onStart={({ text }) => {
              if (!asking || !text.trim()) return;
              flow.answer({ selected: [], text }, text.trim());
              composer.current?.setMessage('');
            }}
          />
        </div>
      </div>
    </ToolCallResultContext.Provider>
  );
}

const quiet: readonly StepId[] = [...sayOnly, 'summary'];

function SetupTurn({
  turn,
  flow,
  last,
  onCreate,
}: Readonly<{
  turn: Turn;
  flow: SetupFlow;
  last: boolean;
  onCreate: () => void;
}>) {
  const { t } = useTranslation('admin-settings-chatbots');
  const { step, lead, result, typed } = turn;
  if (last && flow.thinking) {
    return (
      <p className="animate-pulse text-muted-foreground">
        {t('wizard.thinking')}
      </p>
    );
  }
  return (
    <>
      <div className="animate-in space-y-3 duration-500 fade-in-0 slide-in-from-bottom-2">
        {lead && <p>{lead}</p>}
        {quiet.includes(step) ? (
          <p>{t(`wizard.say.${step}`, { site: flow.answers.site })}</p>
        ) : (
          <>
            {!result && (
              <p className="text-muted-foreground">
                {t(`wizard.note.${step}`)}
              </p>
            )}
            <AskUserCard
              index={0}
              isStreaming={false}
              result={result}
              toolUse={{
                type: 'tool_use',
                id: step,
                name: 'ask_user',
                params: {
                  questions: [
                    {
                      question: t(`wizard.ask.${step}`),
                      options: turn.choices.map(({ label }) => label),
                      multiSelect: step === 'skills',
                    },
                  ],
                },
              }}
            />
          </>
        )}
        {step === 'summary' && (
          <>
            <SetupSummary answers={flow.answers} />
            <Button size="sm" onClick={onCreate} data-testid="setup-create">
              <Check />
              {t('create')}
            </Button>
          </>
        )}
      </div>
      {typed && (
        <Item
          variant="muted"
          size="sm"
          className="max-w-[85%] self-end whitespace-pre-wrap wrap-anywhere"
        >
          {typed}
        </Item>
      )}
    </>
  );
}
