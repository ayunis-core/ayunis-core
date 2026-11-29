import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';

export enum ReleaseKeynoteErrorCode {
  UNEXPECTED_RELEASE_KEYNOTE_ERROR = 'UNEXPECTED_RELEASE_KEYNOTE_ERROR',
}

export class UnexpectedReleaseKeynoteError extends ApplicationError {
  constructor(error: Error, metadata?: ErrorMetadata) {
    super(
      'Unexpected release keynote error',
      ReleaseKeynoteErrorCode.UNEXPECTED_RELEASE_KEYNOTE_ERROR,
      500,
      metadata,
    );
    this.cause = error;
  }
}
