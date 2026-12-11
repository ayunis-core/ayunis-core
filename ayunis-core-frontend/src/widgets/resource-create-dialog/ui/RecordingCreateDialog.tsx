import { useForm, type UseFormReturn } from 'react-hook-form';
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
import type { OwnerSelection } from '@/features/resource-ownership';
import {
  OwnedResourceCreateDialog,
  type OwnedResourceCreateDialogProps,
} from './OwnedResourceCreateDialog';
import {
  ACCEPTED_AUDIO_PICKER_TYPES,
  isAudioFileName,
} from '@/shared/lib/source-upload/document-upload-policy';

export interface CreateRecordingFormData {
  name: string;
  /** The meeting's audio, uploaded once the recording exists. */
  file: File;
}

export interface CreateRecordingSubmission {
  /** Left out when blank, so the recording gets a placeholder and an AI name. */
  name?: string;
  file: File;
  owner?: OwnerSelection;
}

export function RecordingCreateDialog({
  onCreate,
  ...props
}: Readonly<
  Omit<OwnedResourceCreateDialogProps<CreateRecordingFormData>, 'onCreate'> & {
    onCreate: (data: CreateRecordingSubmission) => Promise<unknown>;
  }
>) {
  const { t } = useTranslation('recordings');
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
      }),
    ),
    defaultValues: { name: '' },
  });

  return (
    <OwnedResourceCreateDialog
      {...props}
      onCreate={({ name, ...data }) =>
        onCreate({ ...data, name: name.trim() || undefined })
      }
      form={form}
      namespace="recordings"
      ownerTestId="recording-create-owner"
      groupedOwners
    >
      <AudioFileField form={form} />
      <RecordingNameField form={form} />
    </OwnedResourceCreateDialog>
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
