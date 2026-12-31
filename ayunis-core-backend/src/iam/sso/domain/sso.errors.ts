import type { UUID } from 'crypto';
import {
  ApplicationError,
  type ErrorMetadata,
} from 'src/common/errors/base.error';

export enum SsoErrorCode {
  INVALID_CONFIGURATION = 'SSO_INVALID_CONFIGURATION',
  CONNECTION_CONFLICT = 'SSO_CONNECTION_CONFLICT',
  CONNECTION_NOT_FOUND = 'SSO_CONNECTION_NOT_FOUND',
  CONNECTION_MUST_BE_DISABLED = 'SSO_CONNECTION_MUST_BE_DISABLED',
  MUST_REMAIN_ENABLED = 'SSO_MUST_REMAIN_ENABLED',
  PASSWORDLESS_USERS_EXIST = 'SSO_PASSWORDLESS_USERS_EXIST',
  DOMAIN_ACCOUNT_CONFLICT = 'SSO_DOMAIN_ACCOUNT_CONFLICT',
  CONNECTION_CHANGED = 'SSO_CONNECTION_CHANGED',
  BROKER_NOT_CONFIGURED = 'SSO_BROKER_NOT_CONFIGURED',
  BROKER_RESPONSE_INVALID = 'SSO_BROKER_RESPONSE_INVALID',
  BROKER_REQUEST_FAILED = 'SSO_BROKER_REQUEST_FAILED',
  BROKER_IDENTITY_CLEANUP_NOT_CONFIGURED = 'SSO_BROKER_IDENTITY_CLEANUP_NOT_CONFIGURED',
  BROKER_IDENTITY_CLEANUP_INCOMPLETE = 'SSO_BROKER_IDENTITY_CLEANUP_INCOMPLETE',
  DISCOVERY_EMAIL_INVALID = 'SSO_DISCOVERY_EMAIL_INVALID',
  CONNECTION_NOT_AVAILABLE = 'SSO_CONNECTION_NOT_AVAILABLE',
  LOGIN_TRANSACTION_INVALID = 'SSO_LOGIN_TRANSACTION_INVALID',
  ORGANIZATION_MISMATCH = 'SSO_ORGANIZATION_MISMATCH',
  ACCOUNT_LINK_REQUIRED = 'SSO_ACCOUNT_LINK_REQUIRED',
  ACCOUNT_LINK_CONFLICT = 'SSO_ACCOUNT_LINK_CONFLICT',
  ACCOUNT_LINK_MISMATCH = 'SSO_ACCOUNT_LINK_MISMATCH',
  JIT_PROVISIONING_DISABLED = 'SSO_JIT_PROVISIONING_DISABLED',
  INVITE_EXPIRED = 'SSO_INVITE_EXPIRED',
  LOGOUT_TOKEN_INVALID = 'SSO_LOGOUT_TOKEN_INVALID',
  UNEXPECTED = 'SSO_UNEXPECTED_ERROR',
}

export abstract class SsoError extends ApplicationError {
  constructor(
    message: string,
    code: SsoErrorCode,
    statusCode: number,
    metadata?: ErrorMetadata,
  ) {
    super(message, code, statusCode, metadata);
  }
}

export class InvalidSsoConfigurationError extends SsoError {
  constructor(field: string) {
    super(
      `Invalid SSO configuration field: ${field}`,
      SsoErrorCode.INVALID_CONFIGURATION,
      400,
      { field },
    );
  }
}

export class SsoConnectionMustBeDisabledError extends SsoError {
  constructor(orgId: UUID) {
    super(
      `Disable SSO for organization '${orgId}' before changing its mapping`,
      SsoErrorCode.CONNECTION_MUST_BE_DISABLED,
      409,
      { orgId },
    );
  }
}

export class SsoMustRemainEnabledError extends SsoError {
  constructor(orgId: UUID) {
    super(
      `SSO must remain enabled for organization '${orgId}' while local password login is disabled`,
      SsoErrorCode.MUST_REMAIN_ENABLED,
      409,
      { orgId },
    );
  }
}

export class SsoJitProvisioningDisabledError extends SsoError {
  constructor() {
    super(
      'This organization requires an invitation before the first SSO login',
      SsoErrorCode.JIT_PROVISIONING_DISABLED,
      403,
    );
  }
}

export class SsoInviteExpiredError extends SsoError {
  constructor() {
    super(
      'The invitation for this SSO account has expired',
      SsoErrorCode.INVITE_EXPIRED,
      409,
    );
  }
}
