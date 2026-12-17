import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  RecordingAudioEmpty,
  type RecordingAudioUpload,
} from './RecordingAudioEmpty';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@/features/recording-templates', () => ({
  RecordingTemplateSelect: () => null,
}));

function renderManagerView(
  { templateId }: { templateId: string | undefined } = {
    templateId: '00000000-0000-0000-0000-000000000000',
  },
) {
  const uploadAudio = vi.fn<RecordingAudioUpload['uploadAudio']>();
  render(
    <RecordingAudioEmpty
      canManage
      audioUpload={{
        uploadAudio,
        uploads: [],
        isUploading: false,
        template: {
          templates: [],
          templateId,
          isLoading: false,
          pick: vi.fn(),
          workspaceId: undefined,
        },
      }}
    />,
  );
  return { uploadAudio };
}

function dropFiles(...files: File[]) {
  fireEvent.drop(screen.getByTestId('recording-audio-upload'), {
    dataTransfer: { files },
  });
}

describe('RecordingAudioEmpty', () => {
  it('refuses a dropped file that is not audio instead of uploading it', () => {
    const { uploadAudio } = renderManagerView();

    dropFiles(new File(['%PDF'], 'agenda.pdf', { type: 'application/pdf' }));

    expect(uploadAudio).not.toHaveBeenCalled();
    screen.getByTestId('recording-audio-not-audio');
  });

  it('uploads only the first of several dropped audio files', () => {
    const { uploadAudio } = renderManagerView();
    const first = new File(['a'], 'part-1.mp3', { type: 'audio/mpeg' });
    const second = new File(['b'], 'part-2.mp3', { type: 'audio/mpeg' });

    dropFiles(first, second);

    expect(uploadAudio).toHaveBeenCalledTimes(1);
    expect(uploadAudio).toHaveBeenCalledWith(first);
  });

  it('uploads nothing until the template of the first minutes is known', () => {
    const { uploadAudio } = renderManagerView({ templateId: undefined });

    dropFiles(new File(['a'], 'sitzung.mp3', { type: 'audio/mpeg' }));

    expect(uploadAudio).not.toHaveBeenCalled();
  });
});
