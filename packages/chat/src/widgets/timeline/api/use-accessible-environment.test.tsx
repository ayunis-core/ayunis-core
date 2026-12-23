import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatClientProvider } from '#/shared/api/chat-client-context.tsx';
import {
  answerChatApi,
  servedChatClient,
} from '#/test-host/serve-chat-api.tsx';
import { useAccessibleEnvironment } from './use-accessible-environment';

const request = vi.fn();

const RATSPROTOKOLLE = {
  id: '1a2b3c4d-0000-4000-8000-000000000001',
  name: 'Ratsprotokolle',
  online: true,
  offers: {
    readFiles: true,
    changeFiles: false,
    runCommands: false,
    useTools: false,
  },
};
const requested = { name: 'Ratsprotokolle', idPrefix: '1a2b3c4d' };

let client: QueryClient;
let accessible: (typeof RATSPROTOKOLLE)[];

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={client}>
      <ChatClientProvider client={servedChatClient()}>
        {children}
      </ChatClientProvider>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  // The app-wide default, under which a cached list would be reused as is.
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 5 * 60 * 1000 } },
  });
  accessible = [];
  request.mockImplementation(() => Promise.resolve(accessible));
  answerChatApi(request);
});

afterEach(() => {
  cleanup();
  client.clear();
});

describe('useAccessibleEnvironment', () => {
  it('finds an environment assigned after an earlier card cached the list without it', async () => {
    const earlier = renderHook(() => useAccessibleEnvironment(requested), {
      wrapper,
    });
    await waitFor(() =>
      expect(earlier.result.current.status).toBe('unavailable'),
    );
    earlier.unmount();

    accessible = [RATSPROTOKOLLE];
    const later = renderHook(() => useAccessibleEnvironment(requested), {
      wrapper,
    });

    expect(later.result.current.status).toBe('loading');
    await waitFor(() =>
      expect(later.result.current).toEqual({
        status: 'found',
        environment: RATSPROTOKOLLE,
      }),
    );
  });

  it("waits for its own fetch instead of reporting an earlier card's failed one", async () => {
    const mount = () =>
      renderHook(() => useAccessibleEnvironment(requested), { wrapper });
    const first = mount();
    await waitFor(() =>
      expect(first.result.current.status).toBe('unavailable'),
    );
    first.unmount();
    request.mockRejectedValueOnce(new Error('Bad Gateway'));
    const failed = mount();
    await waitFor(() =>
      expect(client.getQueryCache().getAll()[0]?.state.status).toBe('error'),
    );
    failed.unmount();

    accessible = [RATSPROTOKOLLE];
    const later = mount();

    expect(later.result.current.status).toBe('loading');
    await waitFor(() => expect(later.result.current.status).toBe('found'));
  });

  it('never finds another environment that took the requested name', async () => {
    accessible = [
      { ...RATSPROTOKOLLE, id: '9f8e7d6c-0000-4000-8000-000000000002' },
    ];

    const { result } = renderHook(() => useAccessibleEnvironment(requested), {
      wrapper,
    });

    await waitFor(() => expect(result.current.status).toBe('unavailable'));
  });

  // The run attaches only online environments, so confirming could not work.
  it('reports an offline environment as unavailable', async () => {
    accessible = [{ ...RATSPROTOKOLLE, online: false }];

    const { result } = renderHook(() => useAccessibleEnvironment(requested), {
      wrapper,
    });

    await waitFor(() => expect(result.current.status).toBe('unavailable'));
  });
});
