import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getRecordingTemplatesControllerFindOneQueryKey } from '@/shared/api/endpoints';
import { useDeleteRecordingTemplate } from './useDeleteRecordingTemplate';

const { request, navigate } = vi.hoisted(() => ({
  request: vi.fn(),
  navigate: vi.fn(),
}));

vi.mock('@/shared/api/request', async () => {
  const { requestDouble } = await import('@/shared/api/request-double');
  return { apiRequest: requestDouble(request) };
});
vi.mock('@tanstack/react-router', () => ({
  useRouter: () => ({ navigate }),
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@/shared/lib/toast', () => ({
  showError: vi.fn(),
  showSuccess: vi.fn(),
}));

afterEach(cleanup);

describe('useDeleteRecordingTemplate', () => {
  it('drops the deleted template from the cache, so opening it again does not show it', async () => {
    const client = new QueryClient();
    const key = getRecordingTemplatesControllerFindOneQueryKey('template-id');
    client.setQueryData(key, { id: 'template-id', name: 'Ratsprotokoll' });
    request.mockResolvedValue(undefined);
    navigate.mockResolvedValue(undefined);
    const { result } = renderHook(
      () => useDeleteRecordingTemplate('template-id'),
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <QueryClientProvider client={client}>{children}</QueryClientProvider>
        ),
      },
    );

    act(() => result.current.deleteTemplate());

    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith({ to: '/recordings/templates' }),
    );
    await waitFor(() => expect(client.getQueryData(key)).toBeUndefined());
  });
});
