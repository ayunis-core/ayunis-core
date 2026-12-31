import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';

export enum RunErrorCode {
  RUN_EXECUTION_FAILED = 'RUN_EXECUTION_FAILED',
  RUN_INVALID_INPUT = 'RUN_INVALID_INPUT',
  RUN_MAX_ITERATIONS_REACHED = 'RUN_MAX_ITERATIONS_REACHED',
  RUN_TOOL_NOT_FOUND = 'RUN_TOOL_NOT_FOUND',
  RUN_TOOL_EXECUTION_FAILED = 'RUN_TOOL_EXECUTION_FAILED',
  RUN_NO_MODEL_FOUND = 'RUN_NO_MODEL_FOUND',
  RUN_ANONYMIZATION_UNAVAILABLE = 'RUN_ANONYMIZATION_UNAVAILABLE',
  UNEXPECTED_RUN_ERROR = 'UNEXPECTED_RUN_ERROR',
  RUN_CONTEXT_BUDGET_EXCEEDED = 'RUN_CONTEXT_BUDGET_EXCEEDED',
  RUN_IMAGE_LIMIT_EXCEEDED = 'RUN_IMAGE_LIMIT_EXCEEDED',
  RUN_THREAD_BUSY = 'RUN_THREAD_BUSY',
  SOURCE_CITATION_NOT_FOUND = 'SOURCE_CITATION_NOT_FOUND',
}

/**
 * Base run error that all run-specific errors should extend
 */
export abstract class RunError extends ApplicationError {
  constructor(
    message: string,
    code: RunErrorCode,
    statusCode: number = 400,
    metadata?: ErrorMetadata,
  ) {
    super(message, code, statusCode, metadata);
  }
}

/**
 * Error thrown when run input is invalid
 */
export class RunInvalidInputError extends RunError {
  constructor(reason: string, metadata?: ErrorMetadata) {
    super(
      `Invalid run input: ${reason}`,
      RunErrorCode.RUN_INVALID_INPUT,
      400,
      metadata,
    );
  }
}
