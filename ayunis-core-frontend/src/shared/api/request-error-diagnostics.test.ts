import { describe, expect, it } from 'vitest';
import schema from '@openapi/core.openapi.json';
import endpointTemplates from '@/shared/api/request-endpoint-templates.json';
import { ApiError, ApiNetworkError } from '@/shared/api/transport';
import { requestErrorDiagnostics } from './request-error-diagnostics';

interface Failure {
  path: string;
  baseUrl: string;
  method: string;
  status: number;
  body: unknown;
}

function failure(overrides: Partial<Failure> = {}) {
  const { path, baseUrl, method, status, body }: Failure = {
    path: '/threads/private-id?token=secret#private',
    baseUrl: '/api',
    method: 'POST',
    status: 400,
    body: { code: 'VALIDATION_ERROR', message: 'private text' },
    ...overrides,
  };
  return new ApiError(status, body, { method, baseUrl, path });
}

describe('requestErrorDiagnostics', () => {
  it('keeps the template catalog in sync with OpenAPI', () => {
    expect(new Set(endpointTemplates)).toEqual(
      new Set(Object.keys(schema.paths)),
    );
  });
  it('discloses only a catalog template, method, status and allowlisted backend code', () => {
    expect(requestErrorDiagnostics(failure())).toEqual({
      api_endpoint: '/threads/{id}',
      api_method: 'POST',
      api_status: '400',
      api_error_code: 'VALIDATION_ERROR',
    });
  });

  it('prefers static routes over parameter routes', () => {
    expect(
      requestErrorDiagnostics(failure({ path: '/users/name' }))?.api_endpoint,
    ).toBe('/users/name');
  });

  it.each([
    '/not-an-api-route/private-id?secret=value',
    '//external.example/api/threads/id',
    'https://external.example/api/threads/id',
    'https://[invalid',
  ])('does not disclose unknown or external paths: %s', (path) => {
    expect(requestErrorDiagnostics(failure({ path }))?.api_endpoint).toBe(
      'unknown',
    );
  });

  it('supports a configured remote API origin and path prefix', () => {
    expect(
      requestErrorDiagnostics(
        failure({
          path: '/threads/id',
          baseUrl: 'https://api.example/v1/api',
        }),
      )?.api_endpoint,
    ).toBe('/threads/{id}');
  });

  it.each([
    'PRIVATE_CUSTOMER_TEXT',
    'VALIDATION_ERROR secret',
    null,
    { secret: 'value' },
  ])('does not copy an unrecognized backend code: %j', (code) => {
    expect(
      requestErrorDiagnostics(failure({ path: '/threads/id', body: { code } }))
        ?.api_error_code,
    ).toBe('unknown');
  });

  it.each([undefined, null, 'private text', ['VALIDATION_ERROR']])(
    'handles unexpected response data: %j',
    (body) => {
      expect(requestErrorDiagnostics(failure({ body }))?.api_error_code).toBe(
        'unknown',
      );
    },
  );

  it('does not expose an arbitrary method or invalid status', () => {
    const error = failure({ method: 'private-method', status: 123456 });
    expect(requestErrorDiagnostics(error)).toMatchObject({
      api_method: 'unknown',
      api_status: 'unknown',
    });
  });

  it('names the endpoint of a request that got no response', () => {
    const error = new ApiNetworkError(
      { method: 'GET', baseUrl: '/api', path: '/threads/private-id' },
      new TypeError('Failed to fetch'),
    );
    expect(requestErrorDiagnostics(error)).toEqual({
      api_endpoint: '/threads/{id}',
      api_method: 'GET',
      api_status: 'unknown',
      api_error_code: 'unknown',
    });
  });

  it('handles an API error without request details', () => {
    expect(requestErrorDiagnostics(new ApiError(500, undefined))).toEqual({
      api_endpoint: 'unknown',
      api_method: 'unknown',
      api_status: '500',
      api_error_code: 'unknown',
    });
  });

  it('leaves other errors unclassified', () => {
    expect(requestErrorDiagnostics(new Error('boom'))).toBeUndefined();
    expect(requestErrorDiagnostics(null)).toBeUndefined();
  });
});
