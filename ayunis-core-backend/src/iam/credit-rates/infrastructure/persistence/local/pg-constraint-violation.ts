import { QueryFailedError } from 'typeorm';

export const PG_UNIQUE_VIOLATION = '23505';
export const PG_FOREIGN_KEY_VIOLATION = '23503';

export function isConstraintViolation(
  error: unknown,
  code: string,
  constraint: string | undefined,
): boolean {
  if (!(error instanceof QueryFailedError) || constraint === undefined) {
    return false;
  }
  const driverError = error.driverError as {
    code?: string;
    constraint?: string;
  };
  return driverError.code === code && driverError.constraint === constraint;
}
