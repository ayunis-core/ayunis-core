import { renderHook } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import type { UseFormReturn } from 'react-hook-form';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExternalTrainingFormFields } from '@/pages/admin-settings/academy-settings/model/external-training';
import { showError, showSuccess } from '@/shared/lib/toast';
import { useOrgMemberExternalTrainingControllerGetExternalTraining } from '@ayunis/api-client/endpoints';
import {
  useMemberExternalTraining,
  useSaveMemberExternalTraining,
} from './useMemberExternalTraining';

interface SaveCallbacks {
  onSuccess: () => void;
  onError: (error: unknown) => void;
}

const { callbacks, mutate } = vi.hoisted(() => {
  const callbacks: { current?: SaveCallbacks } = {};
  return { callbacks, mutate: vi.fn() };
});

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('@tanstack/react-router', () => ({
  useRouter: () => ({ invalidate: vi.fn() }),
}));

vi.mock('@tanstack/react-query', () => ({
  useIsMutating: () => 0,
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));

vi.mock('@ayunis/api-client/endpoints', () => ({
  getAcademyAccessControllerListOrgCertificatesQueryKey: () => ['list'],
  getOrgMemberExternalTrainingControllerGetExternalTrainingQueryKey: () => [
    'training',
  ],
  getOrgMemberExternalTrainingControllerSetExternalTrainingMutationKey: () => [
    'save',
  ],
  useOrgMemberExternalTrainingControllerGetExternalTraining: vi.fn(),
  useOrgMemberExternalTrainingControllerSetExternalTraining: ({
    mutation,
  }: {
    mutation: SaveCallbacks;
  }) => {
    callbacks.current = mutation;
    return { mutate, isPending: false };
  },
}));

vi.mock('@/shared/lib/toast', () => ({
  showError: vi.fn(),
  showSuccess: vi.fn(),
}));

function rejection(code: string, metadata?: Record<string, string>) {
  const headers = new AxiosHeaders();
  return new AxiosError('rejected', '400', undefined, undefined, {
    status: 400,
    statusText: 'Bad Request',
    headers,
    config: { headers },
    data: { code, message: 'rejected', metadata },
  });
}

const futureDate = rejection('EXTERNAL_TRAINING_DATE_IN_FUTURE');

describe('useSaveMemberExternalTraining', () => {
  const setError = vi.fn();
  const onSaved = vi.fn();
  const form = {
    setError,
  } as unknown as UseFormReturn<ExternalTrainingFormFields>;
  const completedOn = '2026-03-15';

  function startSave(): SaveCallbacks {
    const { result } = renderHook(() => useSaveMemberExternalTraining(form));
    result.current.save('anna', completedOn, onSaved);
    const [variables, formCallbacks] = mutate.mock.calls[0] as [
      unknown,
      SaveCallbacks,
    ];
    expect(variables).toEqual({ userId: 'anna', data: { completedOn } });
    return formCallbacks;
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('gives closing and field errors to the form that started the save', () => {
    const formCallbacks = startSave();

    formCallbacks.onError(futureDate);
    formCallbacks.onSuccess();

    expect(setError).toHaveBeenCalledWith('completedOn', {
      message: 'externalTraining.validation.inFuture',
    });
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it('confirms every save and leaves a field error to the form', () => {
    startSave();

    callbacks.current?.onSuccess();
    callbacks.current?.onError(futureDate);

    expect(showSuccess).toHaveBeenCalledWith('externalTraining.saved');
    expect(showError).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
    expect(setError).not.toHaveBeenCalled();
  });

  it.each([
    ['ACADEMY_ACCESS_ORG_MEMBER_NOT_FOUND', 'externalTraining.error.notFound'],
    ['SOMETHING_ELSE', 'externalTraining.error.generic'],
  ])('reports %s as a toast', (code, message) => {
    startSave();

    callbacks.current?.onError(rejection(code));

    expect(showError).toHaveBeenCalledWith(message);
  });

  it('reports a failure that is not an API answer as a toast', () => {
    startSave();

    callbacks.current?.onError(new Error('offline'));

    expect(showError).toHaveBeenCalledWith('externalTraining.error.generic');
  });
});

describe('useMemberExternalTraining', () => {
  it('does not refetch behind an open dialog, which would reset unsaved dates', () => {
    const load = vi.mocked(
      useOrgMemberExternalTrainingControllerGetExternalTraining,
    );
    load.mockReturnValue({ isPending: true, isError: false } as ReturnType<
      typeof load
    >);

    renderHook(() => useMemberExternalTraining('anna'));

    expect(load.mock.calls[0][1]?.query).toMatchObject({
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    });
  });
});
