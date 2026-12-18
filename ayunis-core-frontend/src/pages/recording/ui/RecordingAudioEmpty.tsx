import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileAudio } from 'lucide-react';
import { FileDropzone } from '@ayunis/ui/components/file-dropzone';
import { Label } from '@ayunis/ui/components/label';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@ayunis/ui/components/empty';
import { PendingUploadItems } from '@/shared/ui/pending-upload-items';
import { RecordingTemplateSelect } from '@/features/recording-templates';
import type { useRecordingAudioUpload } from '@/pages/recording/hooks/useRecordingAudioUpload';
import {
  ACCEPTED_AUDIO_PICKER_TYPES,
  isAudioFileName,
} from '@/shared/lib/source-upload/document-upload-policy';

export type RecordingAudioUpload = ReturnType<typeof useRecordingAudioUpload>;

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
  const templateSelectId = useId();
  const [rejected, setRejected] = useState(false);
  const { uploadAudio, uploads, isUploading, template } = audioUpload;

  const handleFile = (file: File) => {
    const isAudio = isAudioFileName(file.name);
    setRejected(!isAudio);
    if (isAudio) uploadAudio(file);
  };

  return (
    <EmptyContent>
      <div className="grid w-full gap-2 text-left">
        <Label htmlFor={templateSelectId}>{t('audio.templateLabel')}</Label>
        <RecordingTemplateSelect
          id={templateSelectId}
          templates={template.templates}
          value={template.templateId}
          onValueChange={template.pick}
          workspaceId={template.workspaceId}
          disabled={isUploading}
        />
      </div>
      <FileDropzone
        onFileSelect={handleFile}
        accept={ACCEPTED_AUDIO_PICKER_TYPES}
        icon={<FileAudio />}
        label={t('audio.dropzoneLabel')}
        description={t('audio.dropzoneFormats')}
        // The upload waits until the template is known.
        disabled={isUploading || template.templateId === undefined}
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
