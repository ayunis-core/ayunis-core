import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';

export enum EnvironmentErrorCode {
  ENVIRONMENT_NOT_FOUND = 'ENVIRONMENT_NOT_FOUND',
  ENVIRONMENT_NAME_TAKEN = 'ENVIRONMENT_NAME_TAKEN',
  ENVIRONMENT_TEAM_NOT_FOUND = 'ENVIRONMENT_TEAM_NOT_FOUND',
  ENVIRONMENT_NOT_ACCESSIBLE = 'ENVIRONMENT_NOT_ACCESSIBLE',
  ENVIRONMENT_OFFLINE = 'ENVIRONMENT_OFFLINE',
  ENVIRONMENT_CONNECTION_LOST = 'ENVIRONMENT_CONNECTION_LOST',
  ENVIRONMENT_TOOL_TIMEOUT = 'ENVIRONMENT_TOOL_TIMEOUT',
  ENVIRONMENT_TOOL_FAILED = 'ENVIRONMENT_TOOL_FAILED',
  ENVIRONMENT_TOOL_CANCELLED = 'ENVIRONMENT_TOOL_CANCELLED',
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

/**
 * The signed-in user may not use the environment (no longer): not assigned to
 * them, deleted, or remote environments are off for the organization.
 */
export class EnvironmentNotAccessibleError extends EnvironmentError {
  constructor(environmentId: string) {
    super(
      'The remote environment is not available to the user',
      EnvironmentErrorCode.ENVIRONMENT_NOT_ACCESSIBLE,
      404,
      { environmentId },
    );
  }
}

export class EnvironmentOfflineError extends EnvironmentError {
  constructor(environmentId: string) {
    super(
      'The remote environment is offline',
      EnvironmentErrorCode.ENVIRONMENT_OFFLINE,
      503,
      { environmentId },
    );
  }
}

/** The runner's session ended while a call was waiting for its result. */
export class EnvironmentConnectionLostError extends EnvironmentError {
  constructor(environmentId: string) {
    super(
      'The connection to the remote environment was lost during the call',
      EnvironmentErrorCode.ENVIRONMENT_CONNECTION_LOST,
      503,
      { environmentId },
    );
  }
}

export class EnvironmentToolTimeoutError extends EnvironmentError {
  constructor(environmentId: string) {
    super(
      'The remote environment did not finish the call in time',
      EnvironmentErrorCode.ENVIRONMENT_TOOL_TIMEOUT,
      504,
      { environmentId },
    );
  }
}

/** The runner answered the call with a protocol error, such as an oversized result. */
export class EnvironmentToolFailedError extends EnvironmentError {
  constructor(environmentId: string, reason: string) {
    super(reason, EnvironmentErrorCode.ENVIRONMENT_TOOL_FAILED, 502, {
      environmentId,
    });
  }
}

/** The run that made the call was cancelled; the runner was told to stop. */
export class EnvironmentToolCancelledError extends EnvironmentError {
  constructor(environmentId: string) {
    super(
      'The call was cancelled',
      EnvironmentErrorCode.ENVIRONMENT_TOOL_CANCELLED,
      499,
      { environmentId },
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
