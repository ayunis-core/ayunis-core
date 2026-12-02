import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reportError } from '@/shared/lib/appsignal';
import { RouterErrorFallback } from './RouterErrorFallback';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('@/shared/lib/appsignal', () => ({
  reportError: vi.fn(),
}));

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
});
