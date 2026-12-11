import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileAudio } from 'lucide-react';
import { FileDropzone } from '@ayunis/ui/components/file-dropzone';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@ayunis/ui/components/empty';
import { PendingUploadItems } from '@/shared/ui/pending-upload-items';
import type { useUploadRecordingAudio } from '@/features/recording-audio';
import {
  ACCEPTED_AUDIO_PICKER_TYPES,
  isAudioFileName,
} from '@/shared/lib/source-upload/document-upload-policy';

export type RecordingAudioUpload = ReturnType<typeof useUploadRecordingAudio>;

export function RecordingAudioEmpty({
  canManage,
  audioUpload,
}: Readonly<{ canManage: boolean; audioUpload: RecordingAudioUpload }>) {
  const { t } = useTranslation('recordings');

  return (
    <Empty data-testid="recording-audio-empty">
      {canManage ? null : (
        <EmptyMedia variant="icon">
          <FileAudio />
        </EmptyMedia>
      )}
      <EmptyHeader>
        <EmptyTitle>{t('detail.audio.emptyTitle')}</EmptyTitle>
        <EmptyDescription>
          {canManage
            ? t('detail.audio.uploadHint')
            : t('detail.audio.waitingHint')}
        </EmptyDescription>
      </EmptyHeader>
      {canManage ? <RecordingAudioDropzone audioUpload={audioUpload} /> : null}
    </Empty>
  );
}

function RecordingAudioDropzone({
  audioUpload,
}: Readonly<{ audioUpload: RecordingAudioUpload }>) {
  const { t } = useTranslation('recordings');
  const errorId = useId();
  const [rejected, setRejected] = useState(false);
  const { uploadAudio, uploads, isUploading } = audioUpload;

  const handleFile = (file: File) => {
    const isAudio = isAudioFileName(file.name);
    setRejected(!isAudio);
    if (isAudio) uploadAudio(file);
  };

  return (
    <EmptyContent>
      <FileDropzone
        onFileSelect={handleFile}
        accept={ACCEPTED_AUDIO_PICKER_TYPES}
        icon={<FileAudio />}
        label={t('audio.dropzoneLabel')}
        description={t('audio.dropzoneFormats')}
        disabled={isUploading}
        aria-invalid={rejected}
        aria-describedby={rejected ? errorId : undefined}
        data-testid="recording-audio-upload"
        inputProps={{ 'data-testid': 'recording-audio-input' }}
      />
      {rejected ? (
        <p
          id={errorId}
          className="text-sm text-destructive"
          data-testid="recording-audio-not-audio"
        >
          {t('audio.fileNotAudio')}
        </p>
      ) : null}
      <PendingUploadItems uploads={uploads} />
    </EmptyContent>
  );
}
