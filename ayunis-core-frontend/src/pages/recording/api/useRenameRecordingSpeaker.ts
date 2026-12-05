import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { UseFormReturn } from 'react-hook-form';
import {
  getRecordingSummaryControllerSummaryQueryKey,
  getRecordingsControllerTranscriptQueryKey,
  useRecordingsControllerRenameSpeaker,
} from '@ayunis/api-client/endpoints';
import type {
  RecordingSpeakerDto,
  RecordingSummaryResponseDto,
  RecordingTranscriptResponseDto,
} from '@ayunis/api-client/schemas';
import extractErrorData from '@/shared/api/extract-error-data';
import { trackOpenPanelEvent } from '@/shared/lib/openpanel-events';
import { setValidationErrors } from '@/shared/lib/set-validation-errors';
import { showError } from '@/shared/lib/toast';
import type { RenameRecordingSpeakerFormFields } from '@/pages/recording/model/types';

const ERROR_KEYS: Record<string, string> = {
  RECORDING_NOT_FOUND: 'detail.speakers.rename.notFound',
  RECORDING_SPEAKER_NOT_FOUND: 'detail.speakers.rename.notFound',
  UNAUTHORIZED_ACCESS: 'detail.speakers.rename.noPermission',
};

/** Names a speaker, or clears its name; the summary and transcript show it at once. */
export function useRenameRecordingSpeaker(
  recordingId: string,
  form: UseFormReturn<RenameRecordingSpeakerFormFields>,
  onSuccess: () => void,
) {
  const { t } = useTranslation('recordings');
  const queryClient = useQueryClient();

  const showSpeakers = (speakers: RecordingSpeakerDto[]) => {
    queryClient.setQueryData<RecordingTranscriptResponseDto>(
      getRecordingsControllerTranscriptQueryKey(recordingId),
      (transcript) => transcript && { ...transcript, speakers },
    );
    queryClient.setQueryData<RecordingSummaryResponseDto>(
      getRecordingSummaryControllerSummaryQueryKey(recordingId),
      (summary) => summary && { ...summary, speakers },
    );
  };

  const mutation = useRecordingsControllerRenameSpeaker({
    mutation: {
      onSuccess: ({ speakers }, { data }) => {
        showSpeakers(speakers);
        if (data.name !== null)
          trackOpenPanelEvent('recording_speaker_renamed');
        onSuccess();
      },
      onError: (error: unknown) => {
        try {
          const { code, errors } = extractErrorData(error);
          if (code === 'VALIDATION_ERROR' && errors) {
            setValidationErrors(
              form,
              errors,
              t,
              'detail.speakers.rename.validation',
            );
            return;
          }
          showError(t(ERROR_KEYS[code] ?? 'detail.speakers.rename.error'));
        } catch {
          showError(t('detail.speakers.rename.error'));
        }
      },
    },
  });

  return {
    renameSpeaker: (label: string, values: RenameRecordingSpeakerFormFields) =>
      mutation.mutate({
        id: recordingId,
        data: { label, name: values.name.trim() || null },
      }),
    isSaving: mutation.isPending,
  };
}
