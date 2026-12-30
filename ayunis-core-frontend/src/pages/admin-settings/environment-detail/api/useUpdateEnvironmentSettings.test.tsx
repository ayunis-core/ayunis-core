import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getEnvironmentsControllerGetQueryKey,
  type EnvironmentResponseDto,
  type UpdateEnvironmentDto,
} from '@ayunis/api-client';
import { useUpdateEnvironmentSettings } from './useUpdateEnvironmentSettings';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));

vi.mock('@ayunis/api-client/request', () => ({ customAxiosInstance: request }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@/shared/lib/toast', () => ({
  showError: vi.fn(),
  showSuccess: vi.fn(),
}));

const ID = 'environment-id';
const stored = {
  id: ID,
  name: 'Bauakten',
  assignments: { organization: false, teamIds: [] },
  confirmations: { fileChanges: false, commands: false, pluginTools: [] },
} as unknown as EnvironmentResponseDto;

let client: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const cached = () =>
  client.getQueryData<EnvironmentResponseDto>(
    getEnvironmentsControllerGetQueryKey(ID),
  );

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(getEnvironmentsControllerGetQueryKey(ID), stored);
});

afterEach(() => {
  cleanup();
  client.clear();
  request.mockReset();
});

describe('useUpdateEnvironmentSettings', () => {
  it('keeps a newer access save when a confirmation save answers later with the access it saw before', async () => {
    let answerConfirmations: () => void = () => undefined;
    request.mockImplementation(
      ({ data }: { data: UpdateEnvironmentDto }) =>
        new Promise((resolve) => {
          if (data.assignments) {
            resolve({ ...stored, assignments: data.assignments });
            return;
          }
          // Written before the access save, so it still carries the old access.
          answerConfirmations = () =>
            resolve({ ...stored, confirmations: data.confirmations });
        }),
    );
    const { result } = renderHook(
      () => ({
        access: useUpdateEnvironmentSettings(ID),
        confirmations: useUpdateEnvironmentSettings(ID),
      }),
      { wrapper },
    );

    act(() =>
      result.current.confirmations.updateSettings({
        confirmations: { ...stored.confirmations, commands: true },
      }),
    );
    act(() =>
      result.current.access.updateSettings({
        assignments: { organization: true, teamIds: [] },
      }),
    );
    await waitFor(() => expect(result.current.access.isUpdating).toBe(false));
    act(() => answerConfirmations());
    await waitFor(() =>
      expect(result.current.confirmations.isUpdating).toBe(false),
    );

    expect(cached()?.assignments.organization).toBe(true);
    expect(cached()?.confirmations.commands).toBe(true);
  });
});
