import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import { Label } from '@ayunis/ui/components/label';
import { cn } from '@ayunis/ui/lib/cn';
import {
  OwnerSelect,
  useResourceOwnership,
  type OwnerOption,
} from '@/features/resource-ownership';
import type { ToolUseMessageContent } from '@/pages/chat/model/openapi';
import { useCreateRecordingTemplateFromChat } from '@/pages/chat/api/useCreateRecordingTemplateFromChat';
import { proposedRecordingTemplateOwnerKey } from '@/pages/chat/lib/proposed-recording-template-owner';
import {
  reportedOutcome,
  useCardOutcome,
} from '@/pages/chat/ui/chat-widgets/useCardOutcome';
import { RecordingTemplateCardFields } from './RecordingTemplateCardFields';

interface CardValues {
  name: string;
  instructions: string;
  ownerKey: string;
}

interface CreateRecordingTemplateParams {
  name?: string;
  instructions?: string;
  owner_type?: 'personal' | 'team' | 'org';
  team_name?: string;
}

export default function CreateRecordingTemplateWidget({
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
  const card = useCreateCardState(content, result);
  const idPrefix = `create-recording-template-${content.id}`;

  return (
    <div
      className="my-2 w-full space-y-4"
      data-testid="create-recording-template-card"
    >
      <RecordingTemplateCardFields
        idPrefix={idPrefix}
        name={card.values.name}
        onNameChange={card.edit('name')}
        instructions={card.values.instructions}
        onInstructionsChange={card.edit('instructions')}
        disabled={card.created}
        isStreaming={isStreaming}
      />
      <OwnerField
        id={`${idPrefix}-owner`}
        options={card.ownerOptions}
        value={card.values.ownerKey}
        onValueChange={card.edit('ownerKey')}
        disabled={card.created}
      />
      <Button
        onClick={card.create}
        disabled={!card.canCreate}
        className={cn(isStreaming && 'animate-pulse')}
        data-testid="create-recording-template-confirm"
      >
        {card.created
          ? t('chat.tools.create_recording_template.created')
          : t('chat.tools.create_recording_template.create')}
      </Button>
    </div>
  );
}

/** Hidden when the user may create templates only for themself. */
function OwnerField({
  id,
  options,
  value,
  onValueChange,
  disabled,
}: Readonly<{
  id: string;
  options: OwnerOption[];
  value: string;
  onValueChange: (key: string) => void;
  disabled: boolean;
}>) {
  const { t } = useTranslation('ownership');
  if (options.length < 2) return null;
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{t('owner.label')}</Label>
      <OwnerSelect
        id={id}
        options={options}
        value={value}
        onValueChange={onValueChange}
        grouped
        disabled={disabled}
        testId="create-recording-template-owner"
      />
    </div>
  );
}

function useCreateCardState(
  content: ToolUseMessageContent,
  result: string | undefined,
) {
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- content.params may be undefined during streaming even if typed as required
  const params = (content.params || {}) as CreateRecordingTemplateParams;
  // Until permissions and teams load, the options hold only personal, so the
  // proposed owner could not be preselected yet.
  const { options, isLoading: areOwnersLoading } =
    useResourceOwnership('recording');
  const [edits, setEdits] = useState<Partial<CardValues>>({});
  const [created, setCreated] = useState(
    () => reportedOutcome(result) === 'created',
  );
  const outcome = useCardOutcome(content, result);
  const mutation = useCreateRecordingTemplateFromChat({
    onCreated: (savedName) => {
      setCreated(true);
      outcome.report('created', savedName);
    },
  });
  const values = cardValues(edits, params, options);
  const isConfirmable =
    !areOwnersLoading && !mutation.isPending && !created && outcome.canConfirm;

  return {
    values,
    edit: (field: keyof CardValues) => (value: string) =>
      setEdits((previous) => ({ ...previous, [field]: value })),
    ownerOptions: options,
    created,
    canCreate: isConfirmable && isComplete(values),
    create: () =>
      mutation.mutate({
        name: values.name,
        instructions: values.instructions,
        owner: options.find(({ key }) => key === values.ownerKey)?.selection,
      }),
  };
}

/** Until the user edits a field, it follows the call as it streams in. */
function cardValues(
  edits: Partial<CardValues>,
  params: CreateRecordingTemplateParams,
  options: readonly OwnerOption[],
): CardValues {
  return {
    name: edits.name ?? params.name ?? '',
    instructions: edits.instructions ?? params.instructions ?? '',
    ownerKey:
      edits.ownerKey ?? proposedRecordingTemplateOwnerKey(params, options),
  };
}

function isComplete({ name, instructions }: CardValues): boolean {
  return name.trim().length > 0 && instructions.trim().length > 0;
}
