import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';

export enum ArtifactContentErrorCode {
  ARTIFACT_CONTENT_TOO_LARGE = 'ARTIFACT_CONTENT_TOO_LARGE',
  ARTIFACT_INVALID_SPREADSHEET_CONTENT = 'ARTIFACT_INVALID_SPREADSHEET_CONTENT',
}

export class ArtifactContentTooLargeError extends ApplicationError {
  constructor(
    contentLength: number,
    maxLength: number,
    metadata?: ErrorMetadata,
  ) {
    super(
      `Artifact content length (${contentLength} characters) exceeds maximum (${maxLength} characters)`,
      ArtifactContentErrorCode.ARTIFACT_CONTENT_TOO_LARGE,
      400,
      { contentLength, maxLength, ...metadata },
    );
  }
}

export class InvalidSpreadsheetContentError extends ApplicationError {
  constructor(reason: string, metadata?: ErrorMetadata) {
    super(
      `Invalid spreadsheet content: ${reason}`,
      ArtifactContentErrorCode.ARTIFACT_INVALID_SPREADSHEET_CONTENT,
      400,
      metadata,
    );
  }
}
