import { useTranslation } from 'react-i18next';
import type {
  AskUserAnswer,
  AskUserQuestion,
  AskUserQuestionAnswer,
} from '@/conversation/features/ask-user/model/ask-user.ts';

function answerText(answer: AskUserQuestionAnswer | undefined): string {
  if (!answer) return '';
  return [...answer.selected, answer.text].filter(Boolean).join(', ');
}

/** An answered card: each question with what the user gave, or their reply in the chat. */
export function AnsweredQuestions({
  questions,
  answer,
}: Readonly<{
  questions: readonly AskUserQuestion[];
  answer: AskUserAnswer | null;
}>) {
  const { t } = useTranslation('chat');
  const answers = answer && 'answers' in answer ? answer.answers : [];
  return (
    <div className="flex flex-col gap-3" data-testid="ask-user-answered">
      {questions.map((question, index) => (
        <div key={`${index}-${question.question}`} className="text-sm">
          <p className="text-muted-foreground">{question.question}</p>
          {answerText(answers[index]) && (
            <p className="font-medium">{answerText(answers[index])}</p>
          )}
        </div>
      ))}
      {answer && 'reply' in answer && (
        <p className="text-sm text-muted-foreground">
          {t('chat.askUser.repliedInChat', { reply: answer.reply })}
        </p>
      )}
    </div>
  );
}
