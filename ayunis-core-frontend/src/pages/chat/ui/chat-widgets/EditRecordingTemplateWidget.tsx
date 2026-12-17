import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import { cn } from '@ayunis/ui/lib/cn';
import type { ToolUseMessageContent } from '@/pages/chat/model/openapi';
import { useEditRecordingTemplateFromChat } from '@/pages/chat/api/useEditRecordingTemplateFromChat';
import {
  reportedOutcome,
  useCardOutcome,
} from '@/pages/chat/ui/chat-widgets/useCardOutcome';
import { RecordingTemplateCardFields } from './RecordingTemplateCardFields';

interface CardValues {
  name: string;
  instructions: string;
}

interface EditRecordingTemplateParams {
  template_id?: string;
  name?: string;
  instructions?: string;
  change_summary?: string;
}

export default function EditRecordingTemplateWidget({
  content,
  isStreaming = false,
  result,
}: Readonly<{
  content: ToolUseMessageContent;
  isStreaming?: boolean;
  /** The call's result; none while it waits for the user to confirm. */
  result?: string;
}>) {
  const { t } = useTranslation('chat');
  const card = useEditCardState(content, result);

  return (
    <div
      className="my-2 w-full space-y-4"
      data-testid="edit-recording-template-card"
    >
      {card.changeSummary ? (
        <p
          className={cn(
            'text-sm text-muted-foreground',
            isStreaming && 'animate-pulse',
          )}
        >
          {t('chat.tools.edit_recording_template.changeSummary')}:{' '}
          {card.changeSummary}
        </p>
      ) : null}
      <RecordingTemplateCardFields
        idPrefix={`edit-recording-template-${content.id}`}
        name={card.values.name}
        onNameChange={card.edit('name')}
        instructions={card.values.instructions}
        onInstructionsChange={card.edit('instructions')}
        disabled={card.updated}
        isStreaming={isStreaming}
      />
      <EditCardFooter
        card={card}
        showNotFound={!isStreaming && card.notFound}
        isStreaming={isStreaming}
      />
    </div>
  );
}

function EditCardFooter({
  card,
  showNotFound,
  isStreaming,
}: Readonly<{
  card: ReturnType<typeof useEditCardState>;
  showNotFound: boolean;
  isStreaming: boolean;
}>) {
  const { t } = useTranslation('chat');
  return (
    <div className="flex w-full items-center gap-2">
      <Button
        onClick={card.update}
        disabled={!card.canUpdate}
        className={cn(isStreaming && 'animate-pulse')}
        data-testid="edit-recording-template-confirm"
      >
        {card.updated
          ? t('chat.tools.edit_recording_template.updated')
          : t('chat.tools.edit_recording_template.update')}
      </Button>
      {showNotFound ? (
        <p className="text-sm text-destructive">
          {t('chat.tools.edit_recording_template.templateNotFound')}
        </p>
      ) : null}
    </div>
  );
}

function useEditCardState(
  content: ToolUseMessageContent,
  result: string | undefined,
) {
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- content.params may be undefined during streaming even if typed as required
  const params = (content.params || {}) as EditRecordingTemplateParams;
  const [edits, setEdits] = useState<Partial<CardValues>>({});
  const [updated, setUpdated] = useState(
    () => reportedOutcome(result) === 'updated',
  );
  const outcome = useCardOutcome(content, result);
  const target = useEditRecordingTemplateFromChat({
    templateId: params.template_id,
    onUpdated: (savedName) => {
      setUpdated(true);
      outcome.report('updated', savedName);
    },
  });
  const values = cardValues(edits, params, target.existingTemplate);
  const isConfirmable =
    target.targetIsValid && !target.isPending && !updated && outcome.canConfirm;

  return {
    values,
    edit: (field: keyof CardValues) => (value: string) =>
      setEdits((previous) => ({ ...previous, [field]: value })),
    changeSummary: params.change_summary,
    updated,
    notFound:
      !!params.template_id &&
      target.targetLookupComplete &&
      !target.targetIsValid,
    canUpdate: isConfirmable && isComplete(values),
    update: () => target.updateTemplate(values),
  };
}

/**
 * Until the user edits a field, it follows the call as it streams in; an
 * empty parameter means "unchanged", so the template's value fills it.
 */
function cardValues(
  edits: Partial<CardValues>,
  params: EditRecordingTemplateParams,
  existing: CardValues | undefined,
): CardValues {
  return {
    name: edits.name ?? (params.name || existing?.name || ''),
    instructions:
      edits.instructions ??
      (params.instructions || existing?.instructions || ''),
  };
}

function isComplete({ name, instructions }: CardValues): boolean {
  return name.trim().length > 0 && instructions.trim().length > 0;
}
