import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';

export enum CreditRateErrorCode {
  CREDIT_RATE_NOT_FOUND = 'CREDIT_RATE_NOT_FOUND',
  DUPLICATE_CREDIT_RATE_NAME = 'DUPLICATE_CREDIT_RATE_NAME',
  CREDIT_RATE_IN_USE = 'CREDIT_RATE_IN_USE',
  CREDIT_RATE_DEFAULT_CONFLICT = 'CREDIT_RATE_DEFAULT_CONFLICT',
  ORG_NOT_FOUND = 'ORG_NOT_FOUND',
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

export class CreditRateInUseError extends CreditRateError {
  constructor(creditRateId: string, orgCount: number) {
    super(
      `Credit rate with ID ${creditRateId} is assigned to ${orgCount} organization(s)`,
      CreditRateErrorCode.CREDIT_RATE_IN_USE,
      409,
      { creditRateId, orgCount },
    );
  }
}

export class CreditRateDefaultConflictError extends CreditRateError {
  constructor() {
    super(
      'The default credit rate was changed at the same time, try again',
      CreditRateErrorCode.CREDIT_RATE_DEFAULT_CONFLICT,
      409,
    );
  }
}

export class CreditRateOrgNotFoundError extends CreditRateError {
  constructor(orgId: string) {
    super(
      `Organization with ID ${orgId} not found`,
      CreditRateErrorCode.ORG_NOT_FOUND,
      404,
      { orgId },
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
