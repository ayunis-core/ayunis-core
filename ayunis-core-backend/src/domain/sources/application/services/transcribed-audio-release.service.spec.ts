import type { UUID } from 'crypto';
import type { SourceTranscriptRepository } from 'src/domain/sources/application/ports/source-transcript.repository';
import type { DocumentToProcess } from 'src/domain/sources/application/models/document-to-process';
import { createMockSourceRepository } from 'src/domain/sources/application/testing/source.fixtures';
import type { SourceUploadStorageCleanupService } from './source-upload-storage-cleanup.service';
import { TranscribedAudioReleaseService } from './transcribed-audio-release.service';

const SOURCE_ID = '00000000-0000-0000-0000-000000000001' as UUID;
const ORG_ID = '00000000-0000-0000-0000-000000000010' as UUID;
const AUDIO_KEY = `${ORG_ID}/uploads/7f3c/Ratssitzung.mp3`;

function recording(overrides: Partial<DocumentToProcess> = {}) {
  return {
    sourceId: SOURCE_ID,
    orgId: ORG_ID,
    minioPath: AUDIO_KEY,
    fileName: 'Ratssitzung.mp3',
    fileType: 'audio/mpeg',
    retainFile: true,
    ...overrides,
  };
}

describe('TranscribedAudioReleaseService', () => {
  const transcripts = { releaseAudio: jest.fn() };
  const sources = createMockSourceRepository();
  const storage = { remove: jest.fn() };
  const service = new TranscribedAudioReleaseService(
    transcripts as unknown as SourceTranscriptRepository,
    sources,
    storage as unknown as SourceUploadStorageCleanupService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    transcripts.releaseAudio.mockResolvedValue(true);
    sources.findReferencedStorageKeys.mockResolvedValue([]);
    storage.remove.mockResolvedValue(true);
  });

  it('removes the uploaded audio of a recording whose transcript is stored', async () => {
    await service.release(recording());

    expect(transcripts.releaseAudio).toHaveBeenCalledWith(SOURCE_ID, AUDIO_KEY);
    expect(storage.remove).toHaveBeenCalledWith(AUDIO_KEY);
  });

  it('keeps the audio when the source did not let go of it (still processing, failed or deleted)', async () => {
    transcripts.releaseAudio.mockResolvedValue(false);

    await service.release(recording());

    expect(storage.remove).not.toHaveBeenCalled();
  });

  it('keeps a file another source still points at', async () => {
    sources.findReferencedStorageKeys.mockResolvedValue([AUDIO_KEY]);

    await service.release(recording());

    expect(storage.remove).not.toHaveBeenCalled();
  });

  it.each([
    ['a PDF', { fileName: 'Haushalt.pdf', fileType: 'application/pdf' }],
    ['a workbook', { fileName: 'Stellenplan.xlsx', fileType: '' }],
  ])('leaves %s alone', async (_label, file) => {
    await service.release(recording(file));

    expect(transcripts.releaseAudio).not.toHaveBeenCalled();
    expect(storage.remove).not.toHaveBeenCalled();
  });

  it('leaves a legacy staged file to the pipeline that removes it', async () => {
    await service.release(recording({ retainFile: undefined }));

    expect(transcripts.releaseAudio).not.toHaveBeenCalled();
  });

  it('does not fail the finished job when the database or storage is unavailable', async () => {
    transcripts.releaseAudio.mockRejectedValueOnce(
      new Error('connection lost'),
    );
    await expect(service.release(recording())).resolves.toBeUndefined();

    sources.findReferencedStorageKeys.mockRejectedValueOnce(
      new Error('connection lost'),
    );
    await expect(service.release(recording())).resolves.toBeUndefined();
    expect(storage.remove).not.toHaveBeenCalled();
  });
});
