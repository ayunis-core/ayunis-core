import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';

export enum DocumentErrorCode {
  DOCUMENT_EXPORT_TIMEOUT = 'DOCUMENT_EXPORT_TIMEOUT',
  DOCUMENT_UNEXPECTED = 'DOCUMENT_UNEXPECTED',
}

export abstract class DocumentError extends ApplicationError {
  constructor(
    message: string,
    code: DocumentErrorCode,
    statusCode: number = 400,
    metadata?: ErrorMetadata,
  ) {
    super(message, code, statusCode, metadata);
  }
}

export class DocumentExportTimeoutError extends DocumentError {
  constructor(cause: Error) {
    super(
      'Document export timed out',
      DocumentErrorCode.DOCUMENT_EXPORT_TIMEOUT,
      504,
    );
    this.cause = cause;
  }
}

export class UnexpectedDocumentError extends DocumentError {
  constructor(error: Error, metadata?: ErrorMetadata) {
    super(
      'Unexpected document error',
      DocumentErrorCode.DOCUMENT_UNEXPECTED,
      500,
      metadata,
    );
    this.cause = error;
  }
}
