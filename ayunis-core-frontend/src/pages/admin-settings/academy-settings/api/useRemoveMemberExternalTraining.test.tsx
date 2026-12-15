import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { showError, showSuccess } from '@/shared/lib/toast';
import { useRemoveMemberExternalTraining } from './useRemoveMemberExternalTraining';

interface RemoveCallbacks {
  onSuccess: () => void;
  onError: (error: unknown) => void;
  onSettled: () => void;
}

const { confirm, mutate, callbacks, invalidateQueries } = vi.hoisted(() => {
  const callbacks: { current?: RemoveCallbacks } = {};
  return {
    confirm: vi.fn(),
    mutate: vi.fn(),
    callbacks,
    invalidateQueries: vi.fn(),
  };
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
vi.mock('@/widgets/confirmation-modal', () => ({
  useConfirmation: () => ({ confirm }),
}));
vi.mock('@ayunis/api-client/endpoints', () => ({
  getAcademyAccessControllerListOrgCertificatesQueryKey: () => ['list'],
  useOrgMemberExternalTrainingControllerRemoveExternalTraining: ({
    mutation,
  }: {
    mutation: RemoveCallbacks;
  }) => {
    callbacks.current = mutation;
    return { mutate, isPending: false };
  },
}));
vi.mock('@/shared/lib/toast', () => ({
  showError: vi.fn(),
  showSuccess: vi.fn(),
}));

const anna = { userId: 'anna', name: 'Anna Schmidt' };

function askToRemove() {
  const { result } = renderHook(() => useRemoveMemberExternalTraining());
  result.current.removeTraining(anna);
  const [{ onConfirm, variant }] = confirm.mock.calls[0] as [
    { onConfirm: () => void; variant: string },
  ];
  expect(variant).toBe('destructive');
  return onConfirm;
}

describe('useRemoveMemberExternalTraining', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('removes nothing until the admin confirms', () => {
    askToRemove();

    expect(mutate).not.toHaveBeenCalled();
  });

  it("removes the member's external training once confirmed", () => {
    askToRemove()();

    expect(mutate).toHaveBeenCalledWith({ userId: 'anna' });
  });

  it('confirms the removal and refreshes the overview', () => {
    askToRemove();
    callbacks.current?.onSuccess();
    callbacks.current?.onSettled();

    expect(showSuccess).toHaveBeenCalledWith('externalTraining.remove.success');
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ['list'] });
  });

  it('reports a failed removal and still refreshes the overview', () => {
    askToRemove();
    callbacks.current?.onError(new Error('offline'));
    callbacks.current?.onSettled();

    expect(showError).toHaveBeenCalledWith('externalTraining.remove.error');
    expect(invalidateQueries).toHaveBeenCalled();
  });
});
