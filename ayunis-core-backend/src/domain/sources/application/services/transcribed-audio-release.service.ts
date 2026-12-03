import { Injectable, Logger } from '@nestjs/common';
import { detectFileType, isAudioFile } from 'src/common/util/file-type';
import type { DocumentToProcess } from 'src/domain/sources/application/models/document-to-process';
import { SourceRepository } from 'src/domain/sources/application/ports/source.repository';
import { SourceTranscriptRepository } from 'src/domain/sources/application/ports/source-transcript.repository';
import { SourceUploadStorageCleanupService } from './source-upload-storage-cleanup.service';

type ProcessedDocument = Pick<
  DocumentToProcess,
  'sourceId' | 'minioPath' | 'fileName' | 'fileType' | 'retainFile'
>;

/**
 * Removes the uploaded audio of a recording once its transcript is stored:
 * chat, search and summaries work on the transcript, so the recording itself
 * is kept no longer than transcribing it takes (AYC-2275).
 */
@Injectable()
export class TranscribedAudioReleaseService {
  private readonly logger = new Logger(TranscribedAudioReleaseService.name);

  constructor(
    private readonly transcripts: SourceTranscriptRepository,
    private readonly sources: SourceRepository,
    private readonly storage: SourceUploadStorageCleanupService,
  ) {}

  /**
   * Safe to call after any processing attempt: the source lets go of the
   * file only when its text is stored. The reference goes first, so a file
   * whose removal fails is unreferenced and the nightly originals sweep
   * takes it. Never throws; the job it follows has already succeeded.
   */
  async release(document: ProcessedDocument): Promise<void> {
    const { sourceId, minioPath, fileName, fileType } = document;
    if (!document.retainFile) return;
    if (!isAudioFile(detectFileType(fileType, fileName))) return;
    try {
      if (!(await this.transcripts.releaseAudio(sourceId, minioPath))) return;
      const referenced = await this.sources.findReferencedStorageKeys([
        minioPath,
      ]);
      if (referenced.length > 0) return;
      if (await this.storage.remove(minioPath)) {
        this.logger.log({ sourceId }, 'Removed transcribed audio');
      }
    } catch (error) {
      this.logger.warn(
        { sourceId, err: error as Error },
        'Failed to remove transcribed audio',
      );
    }
  }
}
