import * as fs from 'fs';
import { Injectable, Logger } from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { ContextService } from 'src/common/context/services/context.service';
import {
  detectFileType,
  getCanonicalMimeType,
  isDocumentSourceFile,
  isSpreadsheetFile,
  isCSVFile,
  SUPPORTED_FILE_TYPES,
  type DetectedFileType,
} from 'src/common/util/file-type';
import type { UploadedFileRef } from 'src/common/util/source-file-upload';
import { Source } from 'src/domain/sources/domain/source.entity';
import type { DataSourceFileKind } from 'src/domain/sources/domain/data-source-file-kind.type';
import { StartDocumentProcessingUseCase } from 'src/domain/sources/application/use-cases/start-document-processing/start-document-processing.use-case';
import { StartDocumentProcessingCommand } from 'src/domain/sources/application/use-cases/start-document-processing/start-document-processing.command';
import { StartDataSourceProcessingUseCase } from 'src/domain/sources/application/use-cases/start-data-source-processing/start-data-source-processing.use-case';
import { StartDataSourceProcessingCommand } from 'src/domain/sources/application/use-cases/start-data-source-processing/start-data-source-processing.command';
import { DeleteSourcesUseCase } from 'src/domain/sources/application/use-cases/delete-sources/delete-sources.use-case';
import { DeleteSourcesCommand } from 'src/domain/sources/application/use-cases/delete-sources/delete-sources.command';
import {
  UnsupportedFileTypeError,
  UnsupportedSourceFileTypeError,
} from 'src/domain/sources/application/sources.errors';
import { Thread } from 'src/domain/threads/domain/thread.entity';
import { UnexpecteThreadError } from 'src/domain/threads/application/threads.errors';
import { assertThreadHasSourceCapacity } from 'src/domain/threads/application/util/thread-source-capacity.util';
import { FindThreadUseCase } from 'src/domain/threads/application/use-cases/find-thread/find-thread.use-case';
import { FindThreadQuery } from 'src/domain/threads/application/use-cases/find-thread/find-thread.query';
import { AddSourceToThreadUseCase } from 'src/domain/threads/application/use-cases/add-source-to-thread/add-source-to-thread.use-case';
import { AddSourceCommand } from 'src/domain/threads/application/use-cases/add-source-to-thread/add-source.command';
import {
  AddFileSourceToThreadCommand,
  type InMemoryFile,
} from './add-file-source-to-thread.command';
import { getRequiredOrgId } from 'src/common/context/required-context';

@Injectable()
export class AddFileSourceToThreadUseCase {
  private readonly logger = new Logger(AddFileSourceToThreadUseCase.name);

  constructor(
    private readonly findThreadUseCase: FindThreadUseCase,
    private readonly addSourceToThreadUseCase: AddSourceToThreadUseCase,
    private readonly startDocumentProcessingUseCase: StartDocumentProcessingUseCase,
    private readonly startDataSourceProcessingUseCase: StartDataSourceProcessingUseCase,
    private readonly deleteSourcesUseCase: DeleteSourcesUseCase,
    private readonly contextService: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpecteThreadError)
  async execute(command: AddFileSourceToThreadCommand): Promise<Source[]> {
    this.logger.log(
      {
        threadId: command.threadId,
        fileName: command.file.originalname,
      },
      'addFileSourceToThread',
    );

    const detectedType = detectFileType(
      command.file.mimetype,
      command.file.originalname,
    );
    const { thread } = await this.findThreadUseCase.execute(
      new FindThreadQuery(command.threadId),
    );

    // Processing uploads to object storage and enqueues a job, neither of
    // which the attach below can undo cheaply — so the cap is checked first,
    // on the already-loaded thread. AddSourceToThreadUseCase re-checks it
    // against a fresh thread inside a transaction and stays authoritative
    // for concurrent adds.
    assertThreadHasSourceCapacity(thread.sourceAssignments ?? []);

    if (isDocumentSourceFile(detectedType)) {
      return this.addDocumentSource(thread, command, detectedType);
    }
    if (isCSVFile(detectedType) || isSpreadsheetFile(detectedType)) {
      return this.addDataSources(
        thread,
        command,
        isCSVFile(detectedType) ? 'csv' : 'spreadsheet',
      );
    }
    throw new UnsupportedFileTypeError(
      detectedType === 'unknown' ? command.file.originalname : detectedType,
      SUPPORTED_FILE_TYPES,
    );
  }

  private async addDocumentSource(
    thread: Thread,
    command: AddFileSourceToThreadCommand,
    detectedType: DetectedFileType,
  ): Promise<Source[]> {
    const canonicalMimeType = getCanonicalMimeType(detectedType);
    if (!canonicalMimeType) {
      throw new UnsupportedSourceFileTypeError(detectedType);
    }
    const source = await this.startDocumentProcessingUseCase.execute(
      new StartDocumentProcessingCommand({
        fileData: await readFileData(command.file),
        fileName: command.file.originalname,
        fileType: canonicalMimeType,
        createdBy: command.createdBy,
      }),
    );
    await this.attachOrCompensate(thread, [source]);
    return [source];
  }

  private async addDataSources(
    thread: Thread,
    command: AddFileSourceToThreadCommand,
    kind: DataSourceFileKind,
  ): Promise<Source[]> {
    const sources = await this.startDataSourceProcessingUseCase.execute(
      new StartDataSourceProcessingCommand({
        fileData: await readFileData(command.file),
        fileName: command.file.originalname,
        kind,
        createdBy: command.createdBy,
        // A workbook creates one source per data sheet; re-check the cap with
        // the real count so an oversized upload is rejected before any
        // sources, storage objects, or jobs exist.
        ensureCapacityFor: (sourceCount) =>
          assertThreadHasSourceCapacity(
            thread.sourceAssignments ?? [],
            sourceCount,
          ),
      }),
    );
    await this.attachOrCompensate(thread, sources);
    return sources;
  }

  // Processing has already started when attaching fails, so the pre-created
  // sources must be deleted or they survive as untracked orphans.
  private async attachOrCompensate(
    thread: Thread,
    sources: Source[],
  ): Promise<void> {
    try {
      await this.attachSources(thread, sources);
    } catch (error) {
      try {
        const orgId = getRequiredOrgId(this.contextService);
        await this.deleteSourcesUseCase.execute(
          new DeleteSourcesCommand(
            sources.map((source) => source.id),
            orgId,
          ),
        );
      } catch (cleanupError) {
        this.logger.error(
          {
            sourceIds: sources.map((source) => source.id),
            err: cleanupError as Error,
          },
          'Failed to delete sources after attach failure',
        );
      }
      throw error;
    }
  }

  @Transactional()
  private async attachSources(
    thread: Thread,
    sources: Source[],
  ): Promise<void> {
    for (const source of sources) {
      await this.addSourceToThreadUseCase.execute(
        new AddSourceCommand(thread, source),
      );
    }
  }
}

function readFileData(file: UploadedFileRef | InMemoryFile): Promise<Buffer> {
  return 'data' in file
    ? Promise.resolve(file.data)
    : fs.promises.readFile(file.path);
}
