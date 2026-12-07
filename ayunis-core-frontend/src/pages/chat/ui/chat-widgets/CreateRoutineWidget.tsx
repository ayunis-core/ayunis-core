import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import { Form } from '@ayunis/ui/components/form';
import { cn } from '@ayunis/ui/lib/cn';
import type { ToolUseMessageContent } from '@/pages/chat/model/openapi';
import {
  formFieldsToCreateDto,
  RoutineFormFieldset,
  routineToFormFields,
  useCreateRoutine,
  type Routine,
  type RoutineFormFields,
} from '@/features/routines';
import { RoutineModelField } from '@/widgets/routine-model-field';
import { useRoutineFromProposal } from '@/pages/chat/api/useRoutineFromProposal';
import {
  createRoutineParamsToFormFields,
  parseScheduleParamsKey,
  scheduleParamsKey,
  type CreateRoutineParams,
} from '@/pages/chat/lib/routine-widget-fields';
import { useCardOutcome } from '@/pages/chat/ui/chat-widgets/useCardOutcome';

export default function CreateRoutineWidget({
  content,
  isStreaming = false,
  result,
}: Readonly<{
  content: ToolUseMessageContent;
  isStreaming?: boolean;
  /** The call's result; none while it waits for the user to confirm. */
  result?: string;
}>) {
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- content.params may be undefined during streaming even if typed as required
  const params = (content.params || {}) as CreateRoutineParams;
  const { routine, isLoading } = useRoutineFromProposal(content.id);
  const outcome = useCardOutcome(content, result);

  return (
    <div
      className={cn('my-2 w-full', isStreaming && 'animate-pulse')}
      key={`${content.name}-${content.id}`}
      data-testid="create-routine-widget"
    >
      {/* Remounting once the routine exists shows what was saved, not the proposal. */}
      <CreateRoutineForm
        key={routine?.id ?? 'proposal'}
        toolCallId={content.id}
        params={params}
        createdRoutine={routine}
        lookupPending={isLoading}
        canConfirm={outcome.canConfirm}
        onCreated={(name) => outcome.report('created', name)}
      />
    </div>
  );
}

function CreateRoutineForm({
  toolCallId,
  params,
  createdRoutine,
  lookupPending,
  canConfirm,
  onCreated,
}: Readonly<{
  toolCallId: string;
  params: CreateRoutineParams;
  createdRoutine?: Routine;
  lookupPending: boolean;
  canConfirm: boolean;
  onCreated: (name: string) => void;
}>) {
  const { t } = useTranslation('chat');
  const form = useForm<RoutineFormFields>({
    defaultValues: createdRoutine
      ? routineToFormFields(createdRoutine)
      : createRoutineParamsToFormFields(params),
  });
  // Bridges the gap until the refetched routine list contains the new routine.
  const [justCreated, setJustCreated] = useState(false);
  const { createRoutine, isCreating } = useCreateRoutine(form, () => {
    setJustCreated(true);
    onCreated(form.getValues('name'));
  });
  const created = !!createdRoutine || justCreated;
  // Without the call ID the routine could not be linked to the proposal.
  const disabled =
    !toolCallId || lookupPending || isCreating || created || !canConfirm;

  // Streaming replaces the domains array and the schedule on every update;
  // their text stays equal.
  const allowedDomains = params.allowed_domains?.join('\n');
  const schedule = scheduleParamsKey(params.schedule);
  useEffect(() => {
    if (createdRoutine) return;
    form.reset(
      createRoutineParamsToFormFields({
        name: params.name,
        prompt: params.prompt,
        schedule: parseScheduleParamsKey(schedule),
        internet_access: params.internet_access,
        allowed_domains: allowedDomains?.split('\n'),
      }),
    );
  }, [
    form,
    createdRoutine,
    params.name,
    params.prompt,
    schedule,
    params.internet_access,
    allowedDomains,
  ]);

  return (
    <Form {...form}>
      <form
        onSubmit={(e) =>
          void form.handleSubmit((data) =>
            createRoutine({
              ...formFieldsToCreateDto(data),
              sourceToolCallId: toolCallId,
            }),
          )(e)
        }
        className="space-y-4"
      >
        <RoutineFormFieldset
          form={form}
          disabled={disabled}
          modelField={<RoutineModelField form={form} disabled={disabled} />}
        />
        <Button
          type="submit"
          disabled={disabled}
          data-testid="create-routine-widget-submit"
        >
          {created
            ? t('chat.tools.create_routine.created')
            : t('chat.tools.create_routine.create')}
        </Button>
      </form>
    </Form>
  );
}
