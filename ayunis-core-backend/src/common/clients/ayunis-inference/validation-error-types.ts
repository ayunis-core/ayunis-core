import { isAxiosError } from 'axios';

type WithValidationErrorTypes = Error & { validationErrorTypes?: string[] };

/**
 * Keeps the error types of a 422 (`pdf_unreadable`, `missing`, ...) on the
 * slim transport error. The service's 422 body names only where and which
 * error, never request content, so they may travel where the request may not.
 */
export function withValidationErrorTypes(slim: Error, error: unknown): Error {
  if (!isAxiosError(error) || error.response?.status !== 422) return slim;
  const types = typesOf(error.response.data);
  if (types.length > 0) {
    (slim as WithValidationErrorTypes).validationErrorTypes = types;
  }
  return slim;
}

/** The error types of a 422 from ayunis-inference; empty for anything else. */
export function validationErrorTypesOf(error: unknown): string[] {
  const types = (error as WithValidationErrorTypes | null)
    ?.validationErrorTypes;
  return Array.isArray(types) ? types : [];
}

function typesOf(body: unknown): string[] {
  if (typeof body !== 'object' || body === null || !('detail' in body))
    return [];
  const { detail } = body;
  if (!Array.isArray(detail)) return [];
  return detail
    .map((item: unknown) =>
      typeof item === 'object' && item !== null && 'type' in item
        ? item.type
        : undefined,
    )
    .filter((type): type is string => typeof type === 'string');
}
