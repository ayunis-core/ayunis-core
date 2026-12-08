import { render, screen } from '@testing-library/react';
import { AxiosError } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reportError } from '@/shared/lib/appsignal';
import { RouterErrorFallback } from './RouterErrorFallback';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('@/shared/lib/appsignal', () => ({
  reportError: vi.fn(),
}));

function responseError(status: number, data: unknown = {}): AxiosError {
  return new AxiosError(
    `Request failed with status code ${status}`,
    'ERR_BAD_RESPONSE',
    undefined,
    undefined,
    {
      status,
      statusText: '',
      headers: {},
      config: {} as never,
      data,
    },
  );
}

describe('RouterErrorFallback', () => {
  beforeEach(() => {
    vi.mocked(reportError).mockClear();
  });

  it('reports a route error the router caught instead of only showing the error page', () => {
    const error = new Error('layout crashed');

    render(
      <RouterErrorFallback
        error={error}
        reset={() => undefined}
        info={{ componentStack: '\n    at AuthenticatedLayout' }}
      />,
    );

    expect(screen.getByTestId('error-fallback')).toBeTruthy();
    expect(reportError).toHaveBeenCalledTimes(1);
    expect(reportError).toHaveBeenCalledWith(error, {
      componentStack: '\n    at AuthenticatedLayout',
    });
  });

  it.each([
    ['401', responseError(401, { message: 'Unauthorized', statusCode: 401 })],
    ['403', responseError(403)],
    [
      '404 with a domain code',
      responseError(404, { code: 'THREAD_NOT_FOUND' }),
    ],
  ])(
    'shows the error page without reporting a loader response of %s',
    (_name, error) => {
      render(<RouterErrorFallback error={error} reset={() => undefined} />);

      expect(screen.getByTestId('error-fallback')).toBeTruthy();
      expect(reportError).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['an empty body, as an unknown route answers', ''],
    ['no code', { statusCode: 404, message: 'Not Found' }],
    ['an empty code', { code: '' }],
    ['a non-string code', { code: 404 }],
  ])('reports a loader 404 with %s', (_name, data) => {
    const error = responseError(404, data);

    render(<RouterErrorFallback error={error} reset={() => undefined} />);

    expect(reportError).toHaveBeenCalledWith(error, {
      componentStack: undefined,
    });
  });

  it.each([400, 500])('reports a loader response of %i', (status) => {
    const error = responseError(status);

    render(<RouterErrorFallback error={error} reset={() => undefined} />);

    expect(reportError).toHaveBeenCalledWith(error, {
      componentStack: undefined,
    });
  });
});
