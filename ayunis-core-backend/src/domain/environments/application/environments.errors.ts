import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';

export enum EnvironmentErrorCode {
  ENVIRONMENT_NOT_FOUND = 'ENVIRONMENT_NOT_FOUND',
  ENVIRONMENT_NAME_TAKEN = 'ENVIRONMENT_NAME_TAKEN',
  ENVIRONMENT_TEAM_NOT_FOUND = 'ENVIRONMENT_TEAM_NOT_FOUND',
  UNEXPECTED_ENVIRONMENT_ERROR = 'UNEXPECTED_ENVIRONMENT_ERROR',
}

export abstract class EnvironmentError extends ApplicationError {
  constructor(
    message: string,
    code: EnvironmentErrorCode,
    statusCode: number = 400,
    metadata?: ErrorMetadata,
  ) {
    super(message, code, statusCode, metadata);
  }
}

/** Also for environments of another organization, so IDs can't be probed. */
export class EnvironmentNotFoundError extends EnvironmentError {
  constructor(environmentId: string) {
    super(
      'Environment not found',
      EnvironmentErrorCode.ENVIRONMENT_NOT_FOUND,
      404,
      { environmentId },
    );
  }
}

export class EnvironmentNameTakenError extends EnvironmentError {
  constructor() {
    super(
      'The organization already has an environment with this name',
      EnvironmentErrorCode.ENVIRONMENT_NAME_TAKEN,
      409,
    );
  }
}

/** Also for teams of another organization. */
export class EnvironmentTeamNotFoundError extends EnvironmentError {
  constructor() {
    super(
      'A team to assign does not exist in the organization',
      EnvironmentErrorCode.ENVIRONMENT_TEAM_NOT_FOUND,
      400,
    );
  }
}

export class UnexpectedEnvironmentError extends EnvironmentError {
  constructor() {
    super(
      'Unexpected error occurred',
      EnvironmentErrorCode.UNEXPECTED_ENVIRONMENT_ERROR,
      500,
    );
  }
}
