import { useState } from 'react';
import type { RecordingResponseDto } from '@ayunis/api-client/schemas';
import { useUploadRecordingAudio } from '@/features/recording-audio';
import { useRecordingTemplateChoice } from '@/features/recording-templates';
import {
  ownerOf,
  type CreationOwnerSelection,
} from '@/features/resource-ownership';

function ownerOfRecording(
  recording: RecordingResponseDto,
): CreationOwnerSelection {
  if (recording.ownerType === 'workspace' && recording.workspaceId) {
    return { ownerType: 'workspace', workspaceId: recording.workspaceId };
  }
  return ownerOf(recording) ?? { ownerType: 'personal' };
}

/**
 * The audio upload of a recording without audio, and the template its first
 * minutes come from: the owner's default until a manager picks another.
 */
export function useRecordingAudioUpload(
  recording: RecordingResponseDto,
  canManage: boolean,
) {
  const [picked, setPicked] = useState('');
  const template = useRecordingTemplateChoice({
    owner: ownerOfRecording(recording),
    picked,
    enabled: canManage && recording.status === 'uploading',
  });
  const upload = useUploadRecordingAudio(
    recording.id,
    template.templateId ?? '',
  );
  return {
    ...upload,
    template: {
      ...template,
      pick: setPicked,
      workspaceId: recording.workspaceId,
    },
  };
}
