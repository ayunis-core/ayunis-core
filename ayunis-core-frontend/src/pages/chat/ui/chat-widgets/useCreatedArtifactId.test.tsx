import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCreatedArtifactId } from './useCreatedArtifactId';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));

vi.mock('@ayunis/api-client/request', () => ({ customAxiosInstance: request }));

const THREAD_ID = 'thread-id';
const ARTIFACT = {
  id: 'artifact-id',
  title: 'Report',
  type: 'document',
  createdAt: '2026-01-01T00:00:00.000Z',
};

let client: QueryClient;
let artifacts: (typeof ARTIFACT)[];

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  request.mockClear();
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 5 * 60 * 1000 } },
  });
  artifacts = [];
  request.mockImplementation(async ({ url }: { url: string }) =>
    url === `/artifacts/thread/${THREAD_ID}` ? artifacts : undefined,
  );
});

afterEach(() => {
  cleanup();
  client.clear();
});

describe('useCreatedArtifactId', () => {
  it('resolves a new document before the run ends even when an older title matches', async () => {
    artifacts = [ARTIFACT];
    const { result, rerender } = renderHook(
      (toolResult: string | undefined) =>
        useCreatedArtifactId({
          threadId: THREAD_ID,
          title: ARTIFACT.title,
          type: 'document',
          result: toolResult,
        }),
      { wrapper },
    );
    await waitFor(() => expect(result.current).toBe(ARTIFACT.id));
    artifacts = [
      ARTIFACT,
      { ...ARTIFACT, id: 'new-id', createdAt: '2026-02-01T00:00:00.000Z' },
    ];
    rerender('Tool has been displayed successfully');
    await waitFor(() => expect(result.current).toBe('new-id'));
  });

  it('resolves the artifact as soon as the create tool result arrives, before the run ends', async () => {
    const { result, rerender } = renderHook(
      ({ toolResult }: { toolResult?: string }) =>
        useCreatedArtifactId({
          threadId: THREAD_ID,
          title: 'Report',
          type: 'document',
          result: toolResult,
        }),
      { wrapper, initialProps: {} },
    );
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    expect(result.current).toBeNull();

    artifacts = [ARTIFACT];
    rerender({ toolResult: 'Document created successfully.' });

    await waitFor(() => expect(result.current).toBe('artifact-id'));
  });
});
