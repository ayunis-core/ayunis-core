import { useState } from 'react';
import { useForm, useWatch, type UseFormReturn } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { FileAudio } from 'lucide-react';
import * as z from 'zod';
import { FileDropzone } from '@ayunis/ui/components/file-dropzone';
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@ayunis/ui/components/form';
import { Input } from '@ayunis/ui/components/input';
import type { RecordingTemplateResponseDto } from '@/shared/api/schemas';
import {
  RecordingTemplateSelect,
  useRecordingTemplateChoice,
} from '@/features/recording-templates';
import type {
  CreationOwnerSelection,
  OwnerOption,
  OwnerSelection,
} from '@/features/resource-ownership';
import {
  OwnedResourceCreateDialog,
  type OwnedResourceCreateDialogProps,
} from './OwnedResourceCreateDialog';
import { PERSONAL_OWNER_KEY } from './OwnerChoice';
import {
  ACCEPTED_AUDIO_PICKER_TYPES,
  isAudioFileName,
} from '@/shared/lib/source-upload/document-upload-policy';

export interface CreateRecordingFormData {
  name: string;
  /** The meeting's audio, uploaded once the recording exists. */
  file: File;
  /** The template the user picked; empty while the owner's default applies. */
  templateId: string;
}

export interface CreateRecordingSubmission {
  /** Left out when blank, so the recording gets a placeholder and an AI name. */
  name?: string;
  file: File;
  owner?: OwnerSelection;
  /** The template the first minutes come from, travelling with the audio. */
  templateId: string;
}

function meetingOwner(
  workspaceId: string | undefined,
  ownerOptions: OwnerOption[] | undefined,
  ownerKey: string,
): CreationOwnerSelection {
  if (workspaceId) return { ownerType: 'workspace', workspaceId };
  return (
    ownerOptions?.find((option) => option.key === ownerKey)?.selection ?? {
      ownerType: 'personal',
    }
  );
}

export function RecordingCreateDialog({
  onCreate,
  workspaceId,
  ...props
}: Readonly<
  Omit<OwnedResourceCreateDialogProps<CreateRecordingFormData>, 'onCreate'> & {
    onCreate: (data: CreateRecordingSubmission) => Promise<unknown>;
    /** Set for a workspace's meeting, whose owner is the workspace. */
    workspaceId?: string;
  }
>) {
  const { t } = useTranslation('recordings');
  const [ownerKey, setOwnerKey] = useState(PERSONAL_OWNER_KEY);
  const form = useForm<CreateRecordingFormData>({
    resolver: zodResolver(
      z.object({
        name: z.string().trim().max(255),
        file: z
          .instanceof(File, {
            message: t('createDialog.validation.fileRequired'),
          })
          .refine((file) => isAudioFileName(file.name), {
            message: t('audio.fileNotAudio'),
          }),
        templateId: z.string(),
      }),
    ),
    defaultValues: { name: '', templateId: '' },
  });
  const picked = useWatch({ control: form.control, name: 'templateId' });
  const template = useRecordingTemplateChoice({
    owner: meetingOwner(workspaceId, props.ownerOptions, ownerKey),
    picked,
  });

  return (
    <OwnedResourceCreateDialog
      {...props}
      onCreate={async ({ name, ...data }) => {
        // Submitting is disabled until the owner's default is known.
        if (!template.templateId) throw new Error('No template chosen');
        await onCreate({
          ...data,
          name: name.trim() || undefined,
          templateId: template.templateId,
        });
      }}
      form={form}
      namespace="recordings"
      ownerTestId="recording-create-owner"
      groupedOwners
      ownerKey={ownerKey}
      onOwnerKeyChange={setOwnerKey}
      isSubmitDisabled={template.templateId === undefined}
    >
      <AudioFileField form={form} />
      <TemplateField
        form={form}
        templates={template.templates}
        templateId={template.templateId}
        workspaceId={workspaceId}
      />
      <RecordingNameField form={form} />
    </OwnedResourceCreateDialog>
  );
}

function TemplateField({
  form,
  templates,
  templateId,
  workspaceId,
}: Readonly<{
  form: UseFormReturn<CreateRecordingFormData>;
  templates: readonly RecordingTemplateResponseDto[];
  templateId: string | undefined;
  workspaceId: string | undefined;
}>) {
  const { t } = useTranslation('recordings');

  return (
    <FormField
      control={form.control}
      name="templateId"
      render={({ field }) => (
        <FormItem>
          <FormLabel htmlFor="recording-create-template">
            {t('audio.templateLabel')}
          </FormLabel>
          <RecordingTemplateSelect
            id="recording-create-template"
            templates={templates}
            value={templateId}
            onValueChange={field.onChange}
            workspaceId={workspaceId}
          />
        </FormItem>
      )}
    />
  );
}

function AudioFileField({
  form,
}: Readonly<{ form: UseFormReturn<CreateRecordingFormData> }>) {
  const { t } = useTranslation('recordings');

  return (
    <FormField
      control={form.control}
      name="file"
      render={({ field }) => (
        <FormItem>
          <FormLabel>{t('createDialog.form.fileLabel')}</FormLabel>
          <FormControl>
            <FileDropzone
              ref={field.ref}
              onBlur={field.onBlur}
              file={field.value}
              // Validated at once, so a file that isn't audio is flagged
              // before the user submits.
              onFileSelect={(file) =>
                form.setValue('file', file, {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              }
              onRemove={() => form.resetField('file')}
              accept={ACCEPTED_AUDIO_PICKER_TYPES}
              icon={<FileAudio />}
              label={t('audio.dropzoneLabel')}
              description={t('audio.dropzoneFormats')}
              replaceLabel={t('audio.replaceFile')}
              removeLabel={t('audio.removeFile')}
              data-testid="recording-create-audio-dropzone"
              inputProps={{
                name: field.name,
                'data-testid': 'recording-create-audio',
              }}
            />
          </FormControl>
          <FormDescription>
            {t('createDialog.form.fileDescription')}
          </FormDescription>
          <FormMessage data-testid="recording-create-audio-error" />
        </FormItem>
      )}
    />
  );
}

function RecordingNameField({
  form,
}: Readonly<{ form: UseFormReturn<CreateRecordingFormData> }>) {
  const { t } = useTranslation('recordings');

  return (
    <FormField
      control={form.control}
      name="name"
      render={({ field }) => (
        <FormItem>
          <FormLabel>{t('createDialog.form.nameLabel')}</FormLabel>
          <FormControl>
            <Input
              data-testid="entity-form-name"
              placeholder={t('createDialog.form.namePlaceholder')}
              {...field}
            />
          </FormControl>
          <FormDescription>
            {t('createDialog.form.nameDescription')}
          </FormDescription>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
