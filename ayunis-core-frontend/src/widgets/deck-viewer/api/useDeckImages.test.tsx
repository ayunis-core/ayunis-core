import type { ReactNode } from 'react';
import { AxiosError, AxiosHeaders } from 'axios';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDeckImages } from './useDeckImages';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));

vi.mock('@ayunis/api-client/request', () => ({ customAxiosInstance: request }));

const IMAGES = [
  { id: 'image-1', name: 'rathaus', contentType: 'image/png', sizeBytes: 4 },
];

function failure(status: number): AxiosError {
  return new AxiosError('failed', undefined, undefined, undefined, {
    status,
    statusText: '',
    data: null,
    headers: {},
    config: { headers: new AxiosHeaders() },
  });
}

let client: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function render() {
  return renderHook(() => useDeckImages('deck-id', IMAGES), { wrapper });
}

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

afterEach(() => {
  cleanup();
  client.clear();
  request.mockReset();
});

describe('useDeckImages', () => {
  it('loads an image again in the next viewer after a failed request, instead of keeping it missing', async () => {
    request.mockRejectedValueOnce(failure(502));
    const first = render();
    await waitFor(() =>
      expect(first.result.current).toEqual([{ name: 'rathaus', src: null }]),
    );
    first.unmount();

    request.mockResolvedValueOnce(new Blob(['\x89PNG'], { type: 'image/png' }));
    const second = render();

    await waitFor(() =>
      expect(second.result.current?.[0].src).toMatch(
        /^data:image\/png;base64,/,
      ),
    );
  });

  it('keeps an image the deck no longer has missing without asking again', async () => {
    request.mockRejectedValueOnce(failure(404));
    const first = render();
    await waitFor(() =>
      expect(first.result.current).toEqual([{ name: 'rathaus', src: null }]),
    );
    first.unmount();

    const second = render();

    expect(second.result.current).toEqual([{ name: 'rathaus', src: null }]);
    expect(request).toHaveBeenCalledTimes(1);
  });
});
