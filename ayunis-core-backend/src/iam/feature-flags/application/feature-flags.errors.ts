import { ApplicationError } from 'src/common/errors/base.error';

export enum FeatureFlagsErrorCode {
  UNEXPECTED_ERROR = 'UNEXPECTED_FEATURE_FLAGS_ERROR',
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
