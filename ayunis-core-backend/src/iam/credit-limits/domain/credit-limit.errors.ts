import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';

export enum CreditLimitErrorCode {
  CREDIT_LIMIT_NOT_FOUND = 'CREDIT_LIMIT_NOT_FOUND',
  INVALID_CREDIT_LIMIT = 'INVALID_CREDIT_LIMIT',
  TARGET_NOT_FOUND = 'CREDIT_LIMIT_TARGET_NOT_FOUND',
  USER_CREDIT_LIMIT_EXCEEDED = 'USER_CREDIT_LIMIT_EXCEEDED',
  TEAM_CREDIT_LIMIT_EXCEEDED = 'TEAM_CREDIT_LIMIT_EXCEEDED',
  API_KEY_CREDIT_LIMIT_EXCEEDED = 'API_KEY_CREDIT_LIMIT_EXCEEDED',
  UNEXPECTED_ERROR = 'UNEXPECTED_CREDIT_LIMIT_ERROR',
}

export abstract class CreditLimitError extends ApplicationError {
  constructor(
    message: string,
    code: CreditLimitErrorCode,
    statusCode: number = 400,
    metadata?: ErrorMetadata,
  ) {
    super(message, code, statusCode, metadata);
  }
}

export class InvalidCreditLimitError extends CreditLimitError {
  constructor(message: string, metadata?: ErrorMetadata) {
    super(message, CreditLimitErrorCode.INVALID_CREDIT_LIMIT, 400, metadata);
  }
}
