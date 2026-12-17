import {
  isApiError,
  isApiNetworkError,
  type ApiError,
  type ApiNetworkError,
  type ApiRequestInfo,
} from '@/shared/api/transport';
import endpointTemplates from '@/shared/api/request-endpoint-templates.json';

const methods = new Set([
  'GET',
  'HEAD',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'OPTIONS',
]);
// Only reviewed backend constants belong here; response messages and arbitrary codes are untrusted.
const errorCodes = new Set([
  'VALIDATION_ERROR',
  'INVALID_CREDENTIALS',
  'INVALID_TOKEN',
  'INVALID_PASSWORD',
  'TOKEN_EXPIRED',
  'THREAD_NOT_FOUND',
  'SOURCE_ALREADY_ASSIGNED',
  'SOURCE_LIMIT_EXCEEDED',
  'NO_MODEL_PROVIDED',
  'UNSUPPORTED_IMAGE_CONTENT_TYPE',
]);
const templates = endpointTemplates
  .map((template) => ({ template, segments: template.split('/') }))
  .sort((a, b) => parameterCount(a.template) - parameterCount(b.template));

function parameterCount(template: string): number {
  return template.split('{').length - 1;
}

function endpointTemplate(request: ApiRequestInfo | undefined): string {
  if (!request?.path) return 'unknown';
  try {
    const base = new URL(request.baseUrl || '/', window.location.origin);
    const url = new URL(request.baseUrl + request.path, window.location.origin);
    const prefix = base.pathname.replace(/\/$/, '');
    if (url.origin !== base.origin || !url.pathname.startsWith(prefix + '/')) {
      return 'unknown';
    }
    const segments = url.pathname.slice(prefix.length).split('/');
    return (
      templates.find((entry) => matchesTemplate(entry.segments, segments))
        ?.template ?? 'unknown'
    );
  } catch {
    return 'unknown';
  }
}

function matchesTemplate(template: string[], path: string[]): boolean {
  return (
    template.length === path.length &&
    template.every((segment, index) =>
      segment.startsWith('{')
        ? path[index].length > 0
        : segment === path[index],
    )
  );
}

function backendCode(data: unknown): string {
  if (!data || typeof data !== 'object' || !('code' in data)) return 'unknown';
  return typeof data.code === 'string' && errorCodes.has(data.code)
    ? data.code
    : 'unknown';
}

export function isRequestError(
  error: unknown,
): error is ApiError | ApiNetworkError {
  return isApiError(error) || isApiNetworkError(error);
}

export function requestErrorDiagnostics(
  error: unknown,
): Record<string, string> | undefined {
  if (!isRequestError(error)) return undefined;
  const method = error.request?.method.toUpperCase() ?? '';
  const status = isApiError(error) ? error.status : undefined;
  return {
    api_endpoint: endpointTemplate(error.request),
    api_method: methods.has(method) ? method : 'unknown',
    api_status:
      typeof status === 'number' &&
      Number.isInteger(status) &&
      status >= 100 &&
      status <= 599
        ? String(status)
        : 'unknown',
    api_error_code: backendCode(isApiError(error) ? error.body : undefined),
  };
}
