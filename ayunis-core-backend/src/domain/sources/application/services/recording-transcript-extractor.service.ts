import { Inject, Injectable } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import transcriptionConfig from 'src/config/transcription.config';
import type { ProcessingContext } from 'src/common/types/processing-context';
import type { DocumentToProcess } from 'src/domain/sources/application/models/document-to-process.model';
import { StoredSourceFileService } from 'src/domain/sources/application/services/stored-source-file.service';
import { transcriptChunks } from 'src/domain/sources/application/util/transcript-chunks.util';
import type { TextSourceContentChunk } from 'src/domain/sources/domain/source-content-chunk.entity';
import { TranscribeRecordingUseCase } from 'src/domain/transcriptions/application/use-cases/transcribe-recording/transcribe-recording.use-case';
import { TranscribeCommand } from 'src/domain/transcriptions/application/use-cases/transcribe/transcribe.command';
import type { TranscriptSegment } from 'src/domain/transcriptions/domain/recording-transcript';
import type { Billing } from 'src/iam/quotas/application/models/billing.model';
import type { PreparedContentEmbeddings } from 'src/domain/rag/indexers/application/models/prepared-content-embeddings.model';
import {
  audioStagingRoot,
  withStagedJobFile,
} from 'src/domain/sources/application/util/staged-job-file.util';

export interface ExtractedContent {
  text: string;
  chunks: TextSourceContentChunk[];
  /** Only for recordings that keep their transcript as timed segments. */
  segments?: TranscriptSegment[];
  precomputedEmbeddings?: PreparedContentEmbeddings;
}

/**
 * The meeting-recording step of document processing: the transcript keeps
 * its timed speaker segments, and its chunks are whole speaker turns that
 * know their time range, instead of the text splitter's chunks.
 */
@Injectable()
export class RecordingTranscriptExtractor {
  constructor(
    private readonly storedFiles: StoredSourceFileService,
    private readonly transcribeRecordingUseCase: TranscribeRecordingUseCase,
    @Inject(transcriptionConfig.KEY)
    private readonly transcription: ConfigType<typeof transcriptionConfig>,
  ) {}

  async extract(
    data: DocumentToProcess,
    processingContext: ProcessingContext,
    billing: Billing | undefined,
  ): Promise<ExtractedContent> {
    const { fileName, fileType } = data;
    const { text, segments } = await withStagedJobFile(
      this.storedFiles,
      data,
      audioStagingRoot(this.transcription),
      (recording) =>
        this.transcribeRecordingUseCase.execute(
          new TranscribeCommand({
            file: Buffer.alloc(0),
            recording,
            fileName,
            mimeType: fileType,
            processingContext,
            billing,
          }),
        ),
    );
    return { text, segments, chunks: transcriptChunks(segments, fileName) };
  }
}
