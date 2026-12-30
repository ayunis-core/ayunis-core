import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';

export enum AcademyErrorCode {
  CHAPTER_NOT_FOUND = 'CHAPTER_NOT_FOUND',
  COURSE_MODULE_NOT_FOUND = 'COURSE_MODULE_NOT_FOUND',
  INVALID_REORDER = 'INVALID_REORDER',
  COMPLETION_NOT_FOUND = 'COMPLETION_NOT_FOUND',
  MODULES_BELOW_MINIMUM_TIME = 'MODULES_BELOW_MINIMUM_TIME',
  EXTERNAL_TRAINING_DATE_IN_FUTURE = 'EXTERNAL_TRAINING_DATE_IN_FUTURE',
  EXTERNAL_TRAINING_DATE_OUTSIDE_VALIDITY = 'EXTERNAL_TRAINING_DATE_OUTSIDE_VALIDITY',
  UNEXPECTED_ACADEMY_ERROR = 'UNEXPECTED_ACADEMY_ERROR',
}

export abstract class AcademyError extends ApplicationError {
  constructor(
    message: string,
    code: AcademyErrorCode,
    statusCode: number = 400,
    metadata?: ErrorMetadata,
  ) {
    super(message, code, statusCode, metadata);
  }
}

export class InvalidReorderError extends AcademyError {
  constructor(metadata?: ErrorMetadata) {
    super(
      'The submitted ids do not match the current set of items',
      AcademyErrorCode.INVALID_REORDER,
      400,
      metadata,
    );
  }
}
