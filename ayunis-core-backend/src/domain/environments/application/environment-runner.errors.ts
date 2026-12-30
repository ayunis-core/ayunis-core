import { RUNNER_ERROR_STATUS } from '@ayunis/environment-protocol';
import { ApplicationError } from 'src/common/errors/base.error';

/**
 * Errors of the runner endpoints. Their codes are part of the versioned
 * protocol in `@ayunis/environment-protocol`: the runner decides by `code`
 * whether to stop, open a new session or retry.
 */
export class InvalidSetupTokenError extends ApplicationError {
  constructor() {
    super(
      'The setup token is unknown, already used or expired. Create a new setup token in the admin settings.',
      'invalid_setup_token',
      RUNNER_ERROR_STATUS.invalid_setup_token,
    );
  }
}

export class InvalidRunnerCredentialError extends ApplicationError {
  constructor() {
    super(
      'The credential is no longer valid: the environment was disconnected, set up again or deleted.',
      'invalid_credential',
      RUNNER_ERROR_STATUS.invalid_credential,
    );
  }
}

export class RunnerSessionEndedError extends ApplicationError {
  constructor() {
    super(
      'The session has ended. Open a new session.',
      'session_ended',
      RUNNER_ERROR_STATUS.session_ended,
    );
  }
}

/** Not a protocol code: the runner retries any other error with backoff. */
export class RemoteEnvironmentsDisabledError extends ApplicationError {
  constructor() {
    super(
      'Remote environments are not enabled for this organization',
      'remote_environments_disabled',
      404,
    );
  }
}
