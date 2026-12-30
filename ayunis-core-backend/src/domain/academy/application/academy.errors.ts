import type { UUID } from 'crypto';
import type { ErrorMetadata } from 'src/common/errors/base.error';
import {
  AcademyError,
  AcademyErrorCode,
} from 'src/domain/academy/domain/academy.errors';

export class ChapterNotFoundError extends AcademyError {
  constructor(chapterId: string, metadata?: ErrorMetadata) {
    super(
      `Academy chapter with ID ${chapterId} not found`,
      AcademyErrorCode.CHAPTER_NOT_FOUND,
      404,
      metadata,
    );
  }
}

export class CourseModuleNotFoundError extends AcademyError {
  constructor(courseModuleId: string, metadata?: ErrorMetadata) {
    super(
      `Academy courseModule with ID ${courseModuleId} not found`,
      AcademyErrorCode.COURSE_MODULE_NOT_FOUND,
      404,
      metadata,
    );
  }
}

export class AcademyCompletionNotFoundError extends AcademyError {
  constructor(metadata?: ErrorMetadata) {
    super(
      'The academy has not been completed yet',
      AcademyErrorCode.COMPLETION_NOT_FOUND,
      404,
      metadata,
    );
  }
}

export class ChapterModulesBelowMinimumTimeError extends AcademyError {
  constructor(courseModuleIds: UUID[], minimumSeconds: number) {
    super(
      `${courseModuleIds.length} video page(s) have not been open for ${minimumSeconds} seconds yet`,
      AcademyErrorCode.MODULES_BELOW_MINIMUM_TIME,
      409,
      { courseModuleIds, minimumSeconds },
    );
  }
}

export class ExternalTrainingDateInFutureError extends AcademyError {
  constructor() {
    super(
      'An external training cannot be completed on a future day',
      AcademyErrorCode.EXTERNAL_TRAINING_DATE_IN_FUTURE,
      400,
    );
  }
}

export class ExternalTrainingDateOutsideValidityError extends AcademyError {
  constructor() {
    super(
      'The validity period of an external training completed on this day has already ended',
      AcademyErrorCode.EXTERNAL_TRAINING_DATE_OUTSIDE_VALIDITY,
      400,
    );
  }
}

export class UnexpectedAcademyError extends AcademyError {
  constructor(error: unknown) {
    super(
      'Unexpected error occurred',
      AcademyErrorCode.UNEXPECTED_ACADEMY_ERROR,
      500,
      { error },
    );
  }
}
