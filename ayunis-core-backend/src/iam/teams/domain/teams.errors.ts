import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';

export enum TeamErrorCode {
  TEAM_NOT_FOUND = 'TEAM_NOT_FOUND',
  TEAM_NAME_ALREADY_EXISTS = 'TEAM_NAME_ALREADY_EXISTS',
  TEAM_INVALID_INPUT = 'TEAM_INVALID_INPUT',
  UNEXPECTED_TEAM_ERROR = 'UNEXPECTED_TEAM_ERROR',
}

export abstract class TeamError extends ApplicationError {
  constructor(
    message: string,
    code: TeamErrorCode,
    statusCode: number = 400,
    metadata?: ErrorMetadata,
  ) {
    super(message, code, statusCode, metadata);
  }
}

/**
 * Error thrown when team input is invalid
 */
export class TeamInvalidInputError extends TeamError {
  constructor(reason: string, metadata?: ErrorMetadata) {
    super(
      `Invalid team input: ${reason}`,
      TeamErrorCode.TEAM_INVALID_INPUT,
      400,
      metadata,
    );
  }
}
