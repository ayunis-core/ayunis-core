import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@ayunis/ui/lib/cn';
import {
  chooseOther,
  dropOther,
  isOtherChecked,
  pickOption,
  type AskUserQuestion,
  type QuestionDraft,
} from '#/features/ask-user/model/ask-user.ts';

type DraftUpdate = (update: (draft: QuestionDraft) => QuestionDraft) => void;

interface ChoiceProps {
  readonly type: 'radio' | 'checkbox';
  readonly name: string;
  readonly disabled: boolean;
}

const ROW =
  'flex min-h-10 items-center gap-3 rounded-md border px-3 py-2 text-sm transition-colors';
const ROW_CHECKED = 'border-brand bg-brand/5';
const INDICATOR = 'size-4 shrink-0 accent-brand';

function OptionRow({
  label,
  checked,
  onPick,
  choice,
}: Readonly<{
  label: string;
  checked: boolean;
  onPick: () => void;
  choice: ChoiceProps;
}>) {
  return (
    <label
      className={cn(
        ROW,
        checked && ROW_CHECKED,
        choice.disabled ? 'opacity-70' : 'cursor-pointer hover:bg-muted/50',
      )}
      data-testid="ask-user-option"
    >
      <input
        {...choice}
        checked={checked}
        onChange={onPick}
        className={INDICATOR}
      />
      <span>{label}</span>
    </label>
  );
}

/** The last option: checked once clicked or once it holds text. */
function OtherRow({
  draft,
  multiSelect,
  onChange,
  choice,
}: Readonly<{
  draft: QuestionDraft;
  multiSelect: boolean;
  onChange: DraftUpdate;
  choice: ChoiceProps;
}>) {
  const { t } = useTranslation('chat');
  const checked = isOtherChecked(draft);
  const choose = (text?: string) =>
    onChange((current) => chooseOther(current, multiSelect, text));
  const toggle = () =>
    checked && multiSelect ? onChange(dropOther) : choose();
  return (
    <div
      className={cn(
        ROW,
        checked && ROW_CHECKED,
        choice.disabled && 'opacity-70',
      )}
      data-testid="ask-user-other"
    >
      <input
        {...choice}
        checked={checked}
        aria-label={t('chat.askUser.ownAnswer')}
        onChange={toggle}
        className={INDICATOR}
      />
      <input
        type="text"
        value={draft.text}
        disabled={choice.disabled}
        placeholder={t('chat.askUser.ownAnswer')}
        aria-label={t('chat.askUser.ownAnswer')}
        onFocus={() => choose()}
        onChange={(event) => choose(event.target.value)}
        className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
        data-testid="ask-user-text"
      />
    </div>
  );
}

function OptionList({
  question,
  draft,
  onChange,
  disabled,
}: Readonly<{
  question: AskUserQuestion;
  draft: QuestionDraft;
  onChange: DraftUpdate;
  disabled: boolean;
}>) {
  const choice: ChoiceProps = {
    type: question.multiSelect ? 'checkbox' : 'radio',
    name: useId(),
    disabled,
  };
  return (
    <div className="mt-1 flex flex-col gap-1.5">
      {question.options.map((option) => (
        <OptionRow
          key={option}
          label={option}
          checked={draft.selected.includes(option)}
          onPick={() =>
            onChange((current) =>
              pickOption(current, option, question.multiSelect),
            )
          }
          choice={choice}
        />
      ))}
      <OtherRow
        draft={draft}
        multiSelect={question.multiSelect}
        onChange={onChange}
        choice={choice}
      />
    </div>
  );
}

/** One question of an open card: its options as a list, then the free-text option. */
export function QuestionStep({
  question,
  draft,
  position,
  disabled,
  onChange,
}: Readonly<{
  question: AskUserQuestion;
  draft: QuestionDraft;
  position: { index: number; count: number };
  disabled: boolean;
  onChange: DraftUpdate;
}>) {
  const { t } = useTranslation('chat');
  return (
    <div className="flex flex-col gap-2">
      {position.count > 1 && (
        <p className="text-xs text-muted-foreground">
          {t('chat.askUser.progress', {
            current: position.index + 1,
            count: position.count,
          })}
        </p>
      )}
      <fieldset className="flex flex-col gap-2" data-testid="ask-user-question">
        <legend className="mb-1 font-medium">{question.question}</legend>
        {question.multiSelect && (
          <p className="text-xs text-muted-foreground">
            {t('chat.askUser.multiSelectHint')}
          </p>
        )}
        <OptionList
          question={question}
          draft={draft}
          onChange={onChange}
          disabled={disabled}
        />
      </fieldset>
    </div>
  );
}
