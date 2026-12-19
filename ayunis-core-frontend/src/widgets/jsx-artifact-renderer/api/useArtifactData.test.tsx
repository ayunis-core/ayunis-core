import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useArtifactData } from './useArtifactData';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));

vi.mock('@ayunis/api-client/request', () => ({ customAxiosInstance: request }));

const DATA = {
  artifactId: 'artifact-id',
  versionNumber: 1,
  datasets: [
    {
      name: 'visits',
      origin: 'inline',
      status: 'available',
      columns: ['site'],
      rows: [['Mitte']],
    },
  ],
};

let client: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

afterEach(() => {
  cleanup();
  client.clear();
  request.mockReset();
});

describe('useArtifactData', () => {
  it('makes every dataset unavailable when the data cannot be loaded', async () => {
    request.mockRejectedValue(new Error('network down'));
    const { result } = renderHook(() => useArtifactData('artifact-id', 1), {
      wrapper,
    });

    await waitFor(() => expect(result.current.datasets).toEqual([]));
  });

  it('keeps the loaded data when a later refresh fails', async () => {
    request.mockResolvedValueOnce(DATA);
    const { result } = renderHook(() => useArtifactData('artifact-id', 1), {
      wrapper,
    });
    await waitFor(() => expect(result.current.datasets).toEqual(DATA.datasets));

    request.mockRejectedValueOnce(new Error('network down'));
    await act(async () => {
      await client.refetchQueries();
      // React Query notifies its observers on the next tick.
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(result.current.datasets).toEqual(DATA.datasets);
  });
});
