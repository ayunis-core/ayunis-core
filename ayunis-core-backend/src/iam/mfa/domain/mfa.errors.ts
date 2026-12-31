import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';

export enum MfaErrorCode {
  INVALID_MFA_CODE = 'INVALID_MFA_CODE',
  MFA_LOCKED = 'MFA_LOCKED',
  MFA_ALREADY_ENABLED = 'MFA_ALREADY_ENABLED',
  MFA_NOT_ENABLED = 'MFA_NOT_ENABLED',
  MFA_REQUIRED_BY_ORG = 'MFA_REQUIRED_BY_ORG',
  MFA_ENROLLMENT_NOT_ALLOWED = 'MFA_ENROLLMENT_NOT_ALLOWED',
  MFA_SELF_RESET_NOT_ALLOWED = 'MFA_SELF_RESET_NOT_ALLOWED',
  UNEXPECTED_MFA_ERROR = 'UNEXPECTED_MFA_ERROR',
}

export class MfaAlreadyEnabledError extends ApplicationError {
  constructor(metadata?: ErrorMetadata) {
    super(
      'Two-factor authentication is already enabled',
      MfaErrorCode.MFA_ALREADY_ENABLED,
      409,
      metadata,
    );
  }
}
