import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';

export enum CreditRateErrorCode {
  CREDIT_RATE_NOT_FOUND = 'CREDIT_RATE_NOT_FOUND',
  DUPLICATE_CREDIT_RATE_NAME = 'DUPLICATE_CREDIT_RATE_NAME',
  UNEXPECTED_ERROR = 'UNEXPECTED_CREDIT_RATE_ERROR',
}

export abstract class CreditRateError extends ApplicationError {
  constructor(
    message: string,
    code: CreditRateErrorCode,
    statusCode: number = 400,
    metadata?: ErrorMetadata,
  ) {
    super(message, code, statusCode, metadata);
  }
}

export class CreditRateNotFoundError extends CreditRateError {
  constructor(creditRateId: string) {
    super(
      `Credit rate with ID ${creditRateId} not found`,
      CreditRateErrorCode.CREDIT_RATE_NOT_FOUND,
      404,
      { creditRateId },
    );
  }
}

export class DuplicateCreditRateNameError extends CreditRateError {
  constructor(name: string) {
    super(
      `A credit rate with the name "${name}" already exists`,
      CreditRateErrorCode.DUPLICATE_CREDIT_RATE_NAME,
      409,
      { name },
    );
  }
}

export class UnexpectedCreditRateError extends CreditRateError {
  constructor(error?: unknown) {
    super(
      'Unexpected credit rate error occurred',
      CreditRateErrorCode.UNEXPECTED_ERROR,
      500,
      error instanceof Error ? { error: error.message } : undefined,
    );
  }
}
