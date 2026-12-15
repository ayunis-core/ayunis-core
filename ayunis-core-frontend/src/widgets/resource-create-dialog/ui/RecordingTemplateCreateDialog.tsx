import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { Form } from '@ayunis/ui/components/form';
import {
  CreateEntityDialog,
  useCreateDialogTranslations,
} from '@/widgets/create-entity-dialog';
import { InstructionsField, NameField } from '@/widgets/entity-form-fields';
import type { OwnerOption } from '@/features/resource-ownership';
import {
  recordingTemplateContentSchema,
  type CreateRecordingTemplateSubmission,
  type RecordingTemplateContent,
} from '@/features/recording-templates';
import { OwnerChoice, PERSONAL_OWNER_KEY } from './OwnerChoice';

const EMPTY: RecordingTemplateContent = { name: '', instructions: '' };

/**
 * Creates a template, or a copy of one when `copyOf` is given. A copy is
 * opened by its caller (`open`, `onOpenChange`) and has no trigger button;
 * its form starts from `copyOf` as it is when the dialog mounts.
 */
export function RecordingTemplateCreateDialog({
  onCreate,
  ownerOptions,
  isOwnerChoiceLoading = false,
  copyOf,
  open,
  onOpenChange,
  buttonTestId,
}: Readonly<{
  onCreate: (data: CreateRecordingTemplateSubmission) => Promise<unknown>;
  /** Offered as an owner choice when there is more than one. */
  ownerOptions?: OwnerOption[];
  /** Blocks creating until the owner choice is known. */
  isOwnerChoiceLoading?: boolean;
  copyOf?: RecordingTemplateContent;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  buttonTestId?: string;
}>) {
  const { t } = useTranslation('recording-templates');
  const createTranslations = useCreateDialogTranslations('recording-templates');
  const translations = copyOf
    ? {
        ...createTranslations,
        title: t('copyDialog.title'),
        description: t('copyDialog.description'),
      }
    : createTranslations;
  const isControlled = open !== undefined;
  const [isOwnOpen, setIsOwnOpen] = useState(false);
  const isOpen = isControlled ? open : isOwnOpen;
  const [isLoading, setIsLoading] = useState(false);
  const [ownerKey, setOwnerKey] = useState(PERSONAL_OWNER_KEY);
  const initialValues = copyOf
    ? {
        name: t('copyDialog.name', { name: copyOf.name }),
        instructions: copyOf.instructions,
      }
    : EMPTY;
  const form = useForm<RecordingTemplateContent>({
    resolver: zodResolver(recordingTemplateContentSchema(t)),
    defaultValues: initialValues,
  });

  const setIsOpen = (next: boolean) => {
    if (!next) {
      form.reset(initialValues);
      setOwnerKey(PERSONAL_OWNER_KEY);
    }
    if (isControlled) onOpenChange?.(next);
    else setIsOwnOpen(next);
  };
  const submit = async (data: RecordingTemplateContent) => {
    setIsLoading(true);
    try {
      await onCreate({
        ...data,
        owner: ownerOptions?.find((option) => option.key === ownerKey)
          ?.selection,
      });
      setIsOpen(false);
    } catch {
      // The create hook surfaces the error.
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <CreateEntityDialog
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      onCancel={() => setIsOpen(false)}
      onSubmit={(event) => void form.handleSubmit(submit)(event)}
      isLoading={isLoading}
      translations={translations}
      showIcon
      buttonTestId={buttonTestId}
      hideTrigger={isControlled}
      isSubmitDisabled={isOwnerChoiceLoading}
    >
      <Form {...form}>
        <div className="space-y-6">
          <OwnerChoice
            options={ownerOptions}
            value={ownerKey}
            onValueChange={setOwnerKey}
            grouped
            testId="recording-template-create-owner"
          />
          <NameField
            control={form.control}
            name="name"
            translationNamespace="recording-templates"
          />
          <InstructionsField
            control={form.control}
            name="instructions"
            translationNamespace="recording-templates"
            className="min-h-[200px] max-h-[400px]"
          />
        </div>
      </Form>
    </CreateEntityDialog>
  );
}
