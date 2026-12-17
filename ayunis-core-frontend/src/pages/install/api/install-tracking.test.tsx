import type { ReactNode } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useInstallFromMarketplace } from './useInstallFromMarketplace';
import { useInstallIntegrationFromMarketplace } from './useInstallIntegrationFromMarketplace';
import { useInstallRoutineFromMarketplace } from './useInstallRoutineFromMarketplace';
import type { InstallIntegrationFormFields } from '@/pages/install/model/types';

const { request, client } = vi.hoisted(() => ({
  request: vi.fn(),
  client: { track: vi.fn() },
}));

vi.mock('@/shared/api/request', async () => {
  const { requestDouble } = await import('@/shared/api/request-double');
  return { apiRequest: requestDouble(request) };
});
vi.mock('@/shared/lib/openpanel', () => ({ openPanel: client }));
vi.mock('@/shared/lib/toast', () => ({
  showError: vi.fn(),
  showSuccess: vi.fn(),
}));
vi.mock('@tanstack/react-router', () => ({
  useRouter: () => ({ navigate: vi.fn() }),
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

function wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

async function installSkill(identifier: string) {
  const { result } = renderHook(() => useInstallFromMarketplace(), {
    wrapper,
  });
  await act(() =>
    result.current.mutateAsync({ data: { identifier } }).catch(() => undefined),
  );
}

async function installRoutine(identifier: string) {
  const { result } = renderHook(() => useInstallRoutineFromMarketplace(), {
    wrapper,
  });
  await act(() =>
    result.current.mutateAsync({ data: { identifier } }).catch(() => undefined),
  );
}

async function installIntegration(identifier: string) {
  const form = {
    setError: vi.fn(),
  } as unknown as UseFormReturn<InstallIntegrationFormFields>;
  const { result } = renderHook(
    () => useInstallIntegrationFromMarketplace(form),
    { wrapper },
  );
  await act(() =>
    result.current
      .mutateAsync({ data: { identifier, orgConfigValues: {} } })
      .catch(() => undefined),
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  client.track.mockResolvedValue(undefined);
});
afterEach(cleanup);

describe('install page tracking', () => {
  it('sends skill_installed with the marketplace slug once the skill was installed', async () => {
    request.mockResolvedValue({ id: 'skill-1' });

    await installSkill('protokoll-assistent');

    expect(client.track.mock.calls).toEqual([
      ['skill_installed', { marketplace_slug: 'protokoll-assistent' }],
    ]);
  });

  it('sends routine_installed with the marketplace slug once the routine was installed', async () => {
    request.mockResolvedValue({ id: 'routine-1' });

    await installRoutine('amtsblatt-nrw');

    expect(client.track.mock.calls).toEqual([
      ['routine_installed', { marketplace_slug: 'amtsblatt-nrw' }],
    ]);
  });

  it('sends integration_installed and integration_connected when the install connected the integration', async () => {
    request.mockResolvedValue({
      id: 'integration-1',
      marketplaceIdentifier: 'oparl',
      connectionStatus: 'connected',
    });

    await installIntegration('oparl');

    expect(client.track.mock.calls).toEqual([
      ['integration_installed', { marketplace_slug: 'oparl' }],
      ['integration_connected', { marketplace_slug: 'oparl' }],
    ]);
  });

  it('sends only integration_installed when the connection could not be established', async () => {
    request.mockResolvedValue({
      id: 'integration-1',
      marketplaceIdentifier: 'oparl',
      connectionStatus: 'error',
    });

    await installIntegration('oparl');

    expect(client.track.mock.calls).toEqual([
      ['integration_installed', { marketplace_slug: 'oparl' }],
    ]);
  });

  it('sends nothing when an install failed', async () => {
    request.mockRejectedValue(new Error('install failed'));

    await installSkill('protokoll-assistent');
    await installRoutine('amtsblatt-nrw');
    await installIntegration('oparl');

    expect(client.track).not.toHaveBeenCalled();
  });
});
