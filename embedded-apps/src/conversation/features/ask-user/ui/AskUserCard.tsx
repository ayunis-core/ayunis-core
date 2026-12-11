import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import type { ToolCardProps } from '@/conversation/shared/model/tool-cards.ts';
import { useToolCallResult } from '@/conversation/shared/model/tool-call-result.ts';
import {
  ASK_USER_TOOL_NAME,
  askUserQuestions,
  EMPTY_DRAFT,
  isDraftAnswered,
  parseAskUserAnswer,
  draftAnswer,
  type AskUserQuestion,
  type QuestionDraft,
} from '@/conversation/features/ask-user/model/ask-user.ts';
import { QuestionStep } from '@/conversation/features/ask-user/ui/QuestionStep';
import { AnsweredQuestions } from '@/conversation/features/ask-user/ui/AnsweredQuestions';

function useQuestionSteps(questions: readonly AskUserQuestion[]) {
  const [drafts, setDrafts] = useState<readonly QuestionDraft[]>([]);
  const [step, setStep] = useState(0);
  const current = Math.min(step, Math.max(questions.length - 1, 0));
  const draft = drafts[current] ?? EMPTY_DRAFT;
  return {
    current,
    draft,
    isLast: current >= questions.length - 1,
    change: (update: (draft: QuestionDraft) => QuestionDraft) =>
      setDrafts((all) => {
        const next = [...all];
        next[current] = update(all[current] ?? EMPTY_DRAFT);
        return next;
      }),
    next: () => setStep(current + 1),
    back: () => setStep(current - 1),
    answers: () =>
      questions.map((question, index) =>
        draftAnswer(question, drafts[index] ?? EMPTY_DRAFT),
      ),
  };
}

function StepActions({
  steps,
  canGoOn,
  onSend,
}: Readonly<{
  steps: ReturnType<typeof useQuestionSteps>;
  canGoOn: boolean;
  onSend: () => void;
}>) {
  const { t } = useTranslation('chat');
  return (
    <div className="flex items-center gap-2">
      <Button
        size="sm"
        disabled={!canGoOn}
        onClick={steps.isLast ? onSend : steps.next}
        data-testid={steps.isLast ? 'ask-user-submit' : 'ask-user-next'}
      >
        {steps.isLast ? t('chat.askUser.submit') : t('chat.askUser.next')}
        <ArrowRight />
      </Button>
      {steps.current > 0 && (
        <Button size="sm" variant="ghost" onClick={steps.back}>
          {t('chat.askUser.back')}
        </Button>
      )}
    </div>
  );
}

function OpenQuestions({
  toolCallId,
  questions,
  editable,
}: Readonly<{
  toolCallId: string;
  questions: readonly AskUserQuestion[];
  editable: boolean;
}>) {
  const answering = useToolCallResult();
  const steps = useQuestionSteps(questions);
  const [sent, setSent] = useState(false);
  const question = questions.at(steps.current);
  if (!question) return null;
  const enabled = editable && !sent && answering.canSubmit;
  return (
    <>
      <QuestionStep
        question={question}
        draft={steps.draft}
        position={{ index: steps.current, count: questions.length }}
        disabled={!enabled}
        onChange={steps.change}
      />
      {enabled && (
        <StepActions
          steps={steps}
          canGoOn={isDraftAnswered(steps.draft)}
          onSend={() => {
            setSent(true);
            answering.submit(
              { id: toolCallId, name: ASK_USER_TOOL_NAME },
              JSON.stringify({ answers: steps.answers() }),
            );
          }}
        />
      )}
    </>
  );
}

/**
 * The `ask_user` card, laid out like the chat's own text: the questions one at a time, each with its options
 * and a last free-text option; once answered, what the user gave.
 */
export function AskUserCard({
  toolUse,
  result,
  isStreaming,
}: Readonly<ToolCardProps>) {
  const questions = askUserQuestions(toolUse.params);
  const isAnswered = result !== undefined;
  return (
    <div
      className="my-2 flex w-full max-w-xl flex-col gap-4"
      data-testid="ask-user-card"
      data-state={isAnswered ? 'answered' : 'open'}
    >
      {isAnswered ? (
        <AnsweredQuestions
          questions={questions}
          answer={parseAskUserAnswer(result)}
        />
      ) : (
        <OpenQuestions
          toolCallId={toolUse.id}
          questions={questions}
          editable={!isStreaming}
        />
      )}
    </div>
  );
}
