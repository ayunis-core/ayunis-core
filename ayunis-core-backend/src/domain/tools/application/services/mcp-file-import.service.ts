import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { extname } from 'path';
import { ApplicationError } from 'src/common/errors/base.error';
import {
  detectFileType,
  isCSVFile,
  isSpreadsheetFile,
  MIME_TYPES,
  type DetectedFileType,
} from 'src/common/util/file-type';
import { MAX_SOURCE_FILE_SIZE_BYTES } from 'src/common/util/source-file-upload';
import { PermittedEmbeddingModelNotFoundForOrgError } from 'src/domain/models/application/models.errors';
import {
  EmbeddingsProviderNotFoundError,
  NoEmbeddingsProviderAvailableError,
} from 'src/domain/rag/embeddings/application/embeddings.errors';
import { SourceFileRejection } from 'src/domain/sources/application/models/source-file-rejection.model';
import { CheckSourceFileAcceptanceQuery } from 'src/domain/sources/application/use-cases/check-source-file-acceptance/check-source-file-acceptance.query';
import { CheckSourceFileAcceptanceUseCase } from 'src/domain/sources/application/use-cases/check-source-file-acceptance/check-source-file-acceptance.use-case';
import { SourceCreator } from 'src/domain/sources/domain/source-creator.enum';
import { AddFileSourceToThreadCommand } from 'src/domain/threads/application/use-cases/add-file-source-to-thread/add-file-source-to-thread.command';
import { AddFileSourceToThreadUseCase } from 'src/domain/threads/application/use-cases/add-file-source-to-thread/add-file-source-to-thread.use-case';

/** A file an MCP server embedded as a `resource` with a base64 `blob`. */
export interface McpFileBlob {
  readonly blob: string;
  readonly mimeType?: string;
  readonly uri?: string;
}

interface McpFile {
  readonly name: string;
  readonly mimeType: string;
  readonly type: DetectedFileType;
}

/**
 * Imports a file an MCP server returned as a thread source through the
 * upload pipeline, under the upload rules, and returns the line the model
 * gets in place of the file. A rejected file is a line too, never an error,
 * so the other files and the rest of the result still reach the model.
 */
@Injectable()
export class McpFileImportService {
  private readonly logger = new Logger(McpFileImportService.name);

  constructor(
    private readonly checkSourceFileAcceptance: CheckSourceFileAcceptanceUseCase,
    private readonly addFileSourceToThread: AddFileSourceToThreadUseCase,
  ) {}

  /** `position` numbers the file among the files of one result, from 1. */
  async import(
    blob: McpFileBlob,
    position: number,
    threadId: UUID,
  ): Promise<string> {
    const file = describe(blob, position);
    try {
      return await this.importFile(blob.blob, file, threadId);
    } catch (error) {
      return this.failureLine(file, error);
    }
  }

  private async importFile(
    base64: string,
    file: McpFile,
    threadId: UUID,
  ): Promise<string> {
    // Measured before decoding, so a file over the limit is never decoded.
    const size = decodedSize(base64);
    const rejection = await this.checkSourceFileAcceptance.execute(
      new CheckSourceFileAcceptanceQuery({
        fileName: file.name,
        size,
        maxFileSizeBytes: MAX_SOURCE_FILE_SIZE_BYTES,
      }),
    );
    if (rejection === SourceFileRejection.UNSUPPORTED_TYPE) {
      return `File "${file.name}" (${file.mimeType || extname(file.name) || 'unknown type'}) is not supported and was not imported.`;
    }
    if (rejection === SourceFileRejection.TOO_LARGE) {
      return `File "${file.name}" was not imported: at ${(size / 1024 / 1024).toFixed(1)} MB it exceeds the size limit for this file type.`;
    }

    const sources = await this.addFileSourceToThread.execute(
      new AddFileSourceToThreadCommand({
        threadId,
        file: {
          originalname: file.name,
          mimetype: file.mimeType,
          data: Buffer.from(base64, 'base64'),
        },
        createdBy: SourceCreator.SYSTEM,
      }),
    );
    const ids = sources.map((source) => source.id).join(', ');
    const as = sources.length === 1 ? `source ${ids}` : `sources ${ids}`;
    return isCSVFile(file.type) || isSpreadsheetFile(file.type)
      ? `File "${file.name}" is being imported as ${as} and will be usable with code execution shortly.`
      : `File "${file.name}" is being imported as ${as} and will be readable with the source tools shortly.`;
  }

  private failureLine(file: McpFile, error: unknown): string {
    const reason = guardFailureReason(error);
    if (reason) {
      this.logger.warn(
        { fileName: file.name, reason },
        'MCP file rejected by an upload guard',
      );
      return `File "${file.name}" was not imported: ${reason}.`;
    }
    this.logger.error(
      { fileName: file.name, err: error as Error },
      'Failed to import MCP file',
    );
    return `File "${file.name}" could not be imported.`;
  }
}

function describe(blob: McpFileBlob, position: number): McpFile {
  const mimeType = (blob.mimeType ?? '').split(';')[0].trim().toLowerCase();
  const baseName = fileNameFromUri(blob.uri) ?? `MCP file ${position}`;
  const type = detectType(mimeType, baseName);
  return { name: nameWithExtension(baseName, type), mimeType, type };
}

function fileNameFromUri(uri: string | undefined): string | null {
  if (!uri) return null;
  let path: string;
  try {
    path = new URL(uri).pathname;
  } catch {
    path = uri.split(/[?#]/)[0];
  }
  const segment = path.split('/').pop() ?? '';
  let name: string;
  try {
    name = decodeURIComponent(segment);
  } catch {
    name = segment;
  }
  return name.replace(/\p{Cc}/gu, '').trim() || null;
}

// detectFileType leaves text/plain to the extension (it is too broad for
// uploads); a server that says text/plain sends a text file.
function detectType(mimeType: string, fileName: string): DetectedFileType {
  const type = detectFileType(mimeType, fileName);
  return type === 'unknown' && mimeType === MIME_TYPES.TXT ? 'txt' : type;
}

// The acceptance check and the pipeline type a file by its name alone, so
// the name must carry the extension of the type detected from the MIME type.
function nameWithExtension(name: string, type: DetectedFileType): string {
  if (type === 'unknown' || detectFileType('', name) === type) return name;
  return `${name}.${type}`;
}

function decodedSize(base64: string): number {
  let padding = 0;
  while (padding < 2 && base64.charAt(base64.length - 1 - padding) === '=') {
    padding++;
  }
  return Math.floor(((base64.length - padding) * 3) / 4);
}

function guardFailureReason(error: unknown): string | null {
  if (
    error instanceof PermittedEmbeddingModelNotFoundForOrgError ||
    error instanceof EmbeddingsProviderNotFoundError ||
    error instanceof NoEmbeddingsProviderAvailableError
  ) {
    return 'no embedding model is available to index it';
  }
  if (error instanceof ApplicationError && error.statusCode < 500) {
    return error.message.replace(/\.$/, '');
  }
  return null;
}
