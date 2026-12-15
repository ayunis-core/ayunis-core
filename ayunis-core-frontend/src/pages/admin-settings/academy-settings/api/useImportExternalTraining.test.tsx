import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { showError } from '@/shared/lib/toast';
import { useImportExternalTraining } from './useImportExternalTraining';

interface ImportCallbacks {
  onSuccess: (response: {
    results: { email: string; outcome: string }[];
  }) => void;
  onError: (error: unknown) => void;
  onSettled: () => void;
}

const { callbacks, mutate, invalidateQueries } = vi.hoisted(() => {
  const callbacks: { current?: ImportCallbacks } = {};
  return { callbacks, mutate: vi.fn(), invalidateQueries: vi.fn() };
});

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@tanstack/react-router', () => ({
  useRouter: () => ({ invalidate: vi.fn() }),
}));
vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries }),
}));
vi.mock('@ayunis/api-client/endpoints', () => ({
  getAcademyAccessControllerListOrgCertificatesQueryKey: () => ['list'],
  useOrgExternalTrainingImportControllerImportExternalTraining: ({
    mutation,
  }: {
    mutation: ImportCallbacks;
  }) => {
    callbacks.current = mutation;
    return { mutate, isPending: false };
  },
}));
vi.mock('@/shared/lib/toast', () => ({ showError: vi.fn() }));

const csv = (text: string) => new File([text], 'trainings.csv');

describe('useImportExternalTraining', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sends the rows of a file and keeps the result for the admin', async () => {
    const { result } = renderHook(() => useImportExternalTraining());

    await act(() =>
      result.current.importFile(
        csv('email;completed_on\nanna@example.com;2026-03-15\n'),
      ),
    );
    expect(mutate).toHaveBeenCalledWith({
      data: {
        rows: [{ email: 'anna@example.com', completedOn: '2026-03-15' }],
      },
    });

    act(() =>
      callbacks.current?.onSuccess({
        results: [
          { email: 'anna@example.com', outcome: 'imported' },
          { email: 'ben@example.com', outcome: 'not_found' },
        ],
      }),
    );
    act(() => callbacks.current?.onSettled());
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ['list'] });
    expect(result.current.summary).toEqual({
      imported: 1,
      unchanged: 0,
      skipped: [{ email: 'ben@example.com', outcome: 'not_found' }],
    });

    act(() => result.current.clearSummary());
    expect(result.current.summary).toBeNull();
  });

  it('refuses a file without the two columns before sending anything', async () => {
    const { result } = renderHook(() => useImportExternalTraining());

    await act(() => result.current.importFile(csv('mail,date\na@b.c,x\n')));

    expect(mutate).not.toHaveBeenCalled();
    expect(showError).toHaveBeenCalledWith('import.error.missingColumns');
  });

  it('reports a failed import and still refreshes the overview, since earlier rows may be applied', () => {
    renderHook(() => useImportExternalTraining());

    callbacks.current?.onError(new Error('offline'));
    callbacks.current?.onSettled();

    expect(showError).toHaveBeenCalledWith('import.error.generic');
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ['list'] });
  });
});
