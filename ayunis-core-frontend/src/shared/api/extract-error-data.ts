import { isApiError, isApiNetworkError } from '@/shared/api/transport';

export interface FieldError {
  field: string;
  constraints: string[];
}

interface ErrorData {
  code: string;
  message: string;
  status: number;
  errors?: FieldError[];
  metadata?: Record<string, unknown>;
}

interface ResponseData {
  code?: string;
  message?: string;
  errors?: FieldError[];
  metadata?: Record<string, unknown>;
}

const UNKNOWN_MESSAGE = 'An unknown error occurred';

function responseData(body: unknown): ResponseData {
  return typeof body === 'object' && body !== null ? body : {};
}

export default function extractErrorData(error: unknown): ErrorData {
  if (isApiError(error)) {
    const body = responseData(error.body);
    return {
      code: error.code ?? 'UNKNOWN_ERROR',
      message: body.message ?? UNKNOWN_MESSAGE,
      status: error.status,
      errors: body.errors,
      metadata: body.metadata,
    };
  }
  if (isApiNetworkError(error)) {
    return { code: 'UNKNOWN_ERROR', message: UNKNOWN_MESSAGE, status: 500 };
  }
  throw error;
}
