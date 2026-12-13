import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { StoredSourceFileService } from 'src/domain/sources/application/services/stored-source-file.service';
import { DeleteObjectUseCase } from 'src/domain/storage/application/use-cases/delete-object/delete-object.use-case';
import { SourceRepository } from 'src/domain/sources/application/ports/source.repository.port';
import {
  ParsedSheet,
  SpreadsheetParserPort,
} from 'src/domain/sources/application/ports/spreadsheet-parser.port';
import { MarkSourceFailedUseCase } from 'src/domain/sources/application/use-cases/mark-source-failed/mark-source-failed.use-case';
import { classifySourceProcessingError } from 'src/domain/sources/application/util/classify-source-processing-error.util';
import {
  EmptyFileDataError,
  UnexpectedSourceError,
} from 'src/domain/sources/application/sources.errors';
import { MarkSourceFailedCommand } from 'src/domain/sources/application/use-cases/mark-source-failed/mark-source-failed.command';
import { CSVDataSource } from 'src/domain/sources/domain/sources/data-source.entity';
import { SourceStatus } from 'src/domain/sources/domain/source-status.enum';
import type { DataSourceFileKind } from 'src/domain/sources/domain/data-source-file-kind.type';
import type {
  DataSourceProcessingJobData,
  DataSourceProcessingTarget,
} from 'src/domain/sources/application/ports/data-source-processing.port';
import { classifySourceJobFailure } from 'src/domain/sources/application/models/document-job-retry.model';
import type { ProcessingJobOutcome } from 'src/domain/sources/application/models/processing-job-outcome.model';
import { processingStage } from 'src/common/queue/job-telemetry';
import { cleanupMinioProcessingFile } from 'src/domain/sources/application/util/minio-processing-file.util';
import { ProcessDataSourceCommand } from './process-data-source.command';

/**
 * The spreadsheet pipeline of a data-source queue job: parse the file once
 * and fill each of its sheet sources, or fail them once no retry follows.
 * The caller sets up the job's context and admits its organisation first.
 */
@Injectable()
export class ProcessDataSourceUseCase {
  private readonly logger = new Logger(ProcessDataSourceUseCase.name);

  constructor(
    private readonly storedFiles: StoredSourceFileService,
    private readonly deleteObjectUseCase: DeleteObjectUseCase,
    private readonly sourceRepository: SourceRepository,
    private readonly spreadsheetParser: SpreadsheetParserPort,
    private readonly markSourceFailedUseCase: MarkSourceFailedUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedSourceError)
  async execute({
    job,
  }: ProcessDataSourceCommand): Promise<ProcessingJobOutcome> {
    const { minioPath, fileName, kind, targets } = job.data;
    // Retained originals are released by the hourly sweep, never here.
    const cleanupPath = job.data.retainFile ? null : minioPath;

    try {
      const pending = await this.loadPendingTargets(targets);
      if (pending.length === 0) {
        this.logger.warn(
          { jobId: job.id },
          'No pending sources left for job, skipping',
        );
        await this.cleanupMinioFile(cleanupPath);
        return { failure: null };
      }

      const fileBuffer = await processingStage('data_source.download', () =>
        this.readInput(job.data),
      );
      await job.updateProgress({ stage: 'extracting' });
      const sheets = await processingStage('data_source.extraction', () =>
        this.parseFile(fileBuffer, kind),
      );
      await this.fillSources(pending, sheets);
      await this.cleanupMinioFile(cleanupPath);
      this.logger.log(
        { fileName, sources: pending.length },
        'Data source processing complete',
      );
      return { failure: null };
    } catch (error) {
      this.logger.error(
        { err: error as Error, fileName },
        'Data source processing failed',
      );
      const { final, rethrow } = classifySourceJobFailure(job, error);
      if (final) {
        await this.markPendingTargetsFailed(targets, error);
        await this.cleanupMinioFile(cleanupPath);
      }
      return { failure: rethrow };
    }
  }

  private readInput(data: DataSourceProcessingJobData): Promise<Buffer> {
    const { minioPath, expectedSize, expectedETag } = data;
    return data.retainFile
      ? this.storedFiles.readRetained(minioPath, expectedSize, expectedETag)
      : this.storedFiles.read(minioPath, expectedSize, expectedETag);
  }

  private async loadPendingTargets(
    targets: DataSourceProcessingTarget[],
  ): Promise<{ source: CSVDataSource; sheetName: string | null }[]> {
    const pending: { source: CSVDataSource; sheetName: string | null }[] = [];
    for (const target of targets) {
      const source = await this.sourceRepository.findById(target.sourceId);
      if (source?.status !== SourceStatus.PROCESSING) {
        this.logger.warn(
          {
            sourceId: target.sourceId,
            found: !!source,
          },
          'Source missing or no longer processing, skipping',
        );
        continue;
      }
      if (!(source instanceof CSVDataSource)) {
        throw new Error(`Source ${target.sourceId} is not a CSVDataSource`);
      }

      // Reset processingStartedAt on every attempt so the stale-cleanup
      // cron doesn't race with BullMQ retries on long-running jobs. Guarded
      // UPDATE, not save(): save() would re-insert a row deleted since the
      // findById above.
      const alive = await this.sourceRepository.refreshProcessingHeartbeat(
        target.sourceId,
      );
      if (!alive) {
        this.logger.warn(
          {
            sourceId: target.sourceId,
          },
          'Source deleted mid-load, skipping',
        );
        continue;
      }
      pending.push({ source, sheetName: target.sheetName });
    }
    return pending;
  }

  private async parseFile(
    fileBuffer: Buffer,
    kind: DataSourceFileKind,
  ): Promise<ParsedSheet[]> {
    if (kind === 'csv') {
      const parsed = await this.spreadsheetParser.parseCsv(
        fileBuffer.toString('utf8'),
      );
      return [{ sheetName: '', headers: parsed.headers, rows: parsed.rows }];
    }
    return this.spreadsheetParser.parseWorkbook(fileBuffer);
  }

  private async fillSources(
    pending: { source: CSVDataSource; sheetName: string | null }[],
    sheets: ParsedSheet[],
  ): Promise<void> {
    for (const { source, sheetName } of pending) {
      const parsed =
        sheetName === null
          ? sheets[0]
          : sheets.find((sheet) => sheet.sheetName === sheetName);

      if (!parsed) {
        // Empty sheets are filtered out before sources are created, but a
        // sheet whose used range holds only blank cells passes that cheap
        // check while the full parse still drops it — fail its source.
        await this.tryMarkSourceFailed(
          source.id,
          new EmptyFileDataError(sheetName ?? source.name),
        );
        continue;
      }

      await this.fillSource(source.id, parsed);
    }
  }

  private async fillSource(sourceId: UUID, parsed: ParsedSheet): Promise<void> {
    // Guarded UPDATEs only — a save() here could re-insert a concurrently
    // deleted row (TypeORM save is an upsert), resurrecting sources the user
    // already removed.
    const dataWritten = await this.sourceRepository.updateCsvSourceData(
      sourceId,
      { headers: parsed.headers, rows: parsed.rows },
    );
    if (!dataWritten) {
      this.logger.warn(
        {
          sourceId,
        },
        'Source deleted mid-processing, skipping',
      );
      return;
    }

    const updated = await this.sourceRepository.updateStatusConditionally(
      sourceId,
      SourceStatus.PROCESSING,
      SourceStatus.READY,
      { processingError: null },
    );
    if (!updated) {
      this.logger.warn(
        { sourceId },
        'Conditional update to READY failed — source was deleted or status changed',
      );
    }
  }

  private async markPendingTargetsFailed(
    targets: DataSourceProcessingTarget[],
    error: unknown,
  ): Promise<void> {
    for (const target of targets) {
      const source = await this.sourceRepository.findById(target.sourceId);
      if (source?.status !== SourceStatus.PROCESSING) {
        continue;
      }
      await this.tryMarkSourceFailed(target.sourceId, error);
    }
  }

  private async tryMarkSourceFailed(
    sourceId: UUID,
    error: unknown,
  ): Promise<void> {
    try {
      await this.markSourceFailedUseCase.execute(
        new MarkSourceFailedCommand({
          sourceId,
          errorMessage:
            error instanceof Error ? error.message : 'Unknown processing error',
          errorCode: classifySourceProcessingError(error),
        }),
      );
    } catch (err) {
      this.logger.error(
        {
          sourceId,
          err: err as Error,
        },
        'Failed to mark source as FAILED',
      );
    }
  }

  private async cleanupMinioFile(cleanupPath: string | null): Promise<void> {
    if (cleanupPath === null) return;
    await cleanupMinioProcessingFile(
      this.deleteObjectUseCase,
      this.logger,
      cleanupPath,
    );
  }
}
