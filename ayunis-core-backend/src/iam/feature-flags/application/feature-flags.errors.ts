import { ApplicationError } from 'src/common/errors/base.error';

export enum FeatureFlagsErrorCode {
  FEATURE_FLAG_SET_BY_SERVER_CONFIG = 'FEATURE_FLAG_SET_BY_SERVER_CONFIG',
  ORG_NOT_FOUND = 'ORG_NOT_FOUND',
  UNEXPECTED_ERROR = 'UNEXPECTED_FEATURE_FLAGS_ERROR',
}

/** Server config wins over every saved setting, so saving one would have no effect. */
export class FeatureFlagSetByServerConfigError extends ApplicationError {
  constructor(flag: string) {
    super(
      `${flag} is set by server configuration`,
      FeatureFlagsErrorCode.FEATURE_FLAG_SET_BY_SERVER_CONFIG,
      409,
      { flag },
    );
  }
}

export class FeatureFlagOrgNotFoundError extends ApplicationError {
  constructor(orgId: string) {
    super(
      `Organization with ID ${orgId} not found`,
      FeatureFlagsErrorCode.ORG_NOT_FOUND,
      404,
      { orgId },
    );
  }
}

export class UnexpectedFeatureFlagsError extends ApplicationError {
  constructor(error: Error) {
    super(
      'Unexpected feature flags error',
      FeatureFlagsErrorCode.UNEXPECTED_ERROR,
      500,
      { error },
    );
  }
}
