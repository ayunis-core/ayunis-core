import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';

export enum ThreadErrorCode {
  THREAD_NOT_FOUND = 'THREAD_NOT_FOUND',
  THREAD_CREATION_FAILED = 'THREAD_CREATION_FAILED',
  MESSAGE_ADDITION_FAILED = 'MESSAGE_ADDITION_FAILED',
  SOURCE_ALREADY_ASSIGNED = 'SOURCE_ALREADY_ASSIGNED',
  SOURCE_LIMIT_EXCEEDED = 'SOURCE_LIMIT_EXCEEDED',
  SOURCE_ADDITION_FAILED = 'SOURCE_ADDITION_FAILED',
  SOURCE_REMOVAL_FAILED = 'SOURCE_REMOVAL_FAILED',
  SOURCE_NOT_FOUND = 'SOURCE_NOT_FOUND',
  THREAD_UPDATE_FAILED = 'THREAD_UPDATE_FAILED',
  MODEL_REPLACEMENT_FAILED = 'MODEL_REPLACEMENT_FAILED',
  NO_MODEL_PROVIDED = 'NO_MODEL_PROVIDED',
  CONFLICTING_MODEL_SELECTION = 'CONFLICTING_MODEL_SELECTION',
  MODEL_MODE_UNAVAILABLE = 'MODEL_MODE_UNAVAILABLE',
  GENERATED_IMAGE_NOT_FOUND = 'GENERATED_IMAGE_NOT_FOUND',
  MESSAGE_IMAGE_NOT_FOUND = 'MESSAGE_IMAGE_NOT_FOUND',
  GENERATED_IMAGE_SAVE_FAILED = 'GENERATED_IMAGE_SAVE_FAILED',
  UNSUPPORTED_IMAGE_CONTENT_TYPE = 'UNSUPPORTED_IMAGE_CONTENT_TYPE',
  THREAD_FILE_NOT_FOUND = 'THREAD_FILE_NOT_FOUND',
  THREAD_FILE_ADDED_BY_SKILL = 'THREAD_FILE_ADDED_BY_SKILL',
  THREAD_FILE_NOT_STORED = 'THREAD_FILE_NOT_STORED',
  INVALID_PAST_MESSAGE_PATTERN = 'INVALID_PAST_MESSAGE_PATTERN',
  PAST_MESSAGE_SEARCH_TIMEOUT = 'PAST_MESSAGE_SEARCH_TIMEOUT',
  COMPACTION_CUT_NOT_IN_THREAD = 'COMPACTION_CUT_NOT_IN_THREAD',
  THREAD_HAS_OTHER_ENVIRONMENT = 'THREAD_HAS_OTHER_ENVIRONMENT',
  UNEXPECTED_THREAD_ERROR = 'UNEXPECTED_THREAD_ERROR',
}

/**
 * Base thread error that all thread-specific errors should extend
 */
export abstract class ThreadError extends ApplicationError {
  constructor(
    message: string,
    code: ThreadErrorCode,
    statusCode: number = 400,
    metadata?: ErrorMetadata,
  ) {
    super(message, code, statusCode, metadata);
  }
}

export class SourceAlreadyAssignedError extends ThreadError {
  constructor(sourceId: string, metadata?: ErrorMetadata) {
    super(
      `Source with ID ${sourceId} is already assigned to a thread`,
      ThreadErrorCode.SOURCE_ALREADY_ASSIGNED,
      409,
      metadata,
    );
  }
}

export class ThreadSourceLimitExceededError extends ThreadError {
  constructor(limit: number, metadata?: ErrorMetadata) {
    super(
      `Cannot add more than ${limit} sources to a thread`,
      ThreadErrorCode.SOURCE_LIMIT_EXCEEDED,
      409,
      { limit, ...metadata },
    );
  }
}

export class NoModelProvidedError extends ThreadError {
  constructor(userId?: string, metadata?: ErrorMetadata) {
    super('No model provided', ThreadErrorCode.NO_MODEL_PROVIDED, 400, {
      ...(userId && { userId }),
      ...metadata,
    });
  }
}

export class ConflictingModelSelectionError extends ThreadError {
  constructor(metadata?: ErrorMetadata) {
    super(
      'Provide either a model or a mode, not both',
      ThreadErrorCode.CONFLICTING_MODEL_SELECTION,
      400,
      metadata,
    );
  }
}
