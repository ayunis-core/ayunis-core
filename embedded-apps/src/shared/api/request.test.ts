import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  threadsControllerFindAll,
  threadsControllerUpdateTitle,
} from '@/shared/api/endpoints';
import {
  configureApiTransport,
  createApiTransport,
  getApiTransport,
  isApiError,
} from '@/shared/api/transport';

const configured = getApiTransport();

function useBearerTransport() {
  configureApiTransport(
    createApiTransport({
      baseUrl: 'https://core.test/api',
      credentials: 'omit',
      authorization: { getHeader: () => 'Bearer pane' },
    }),
  );
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  configureApiTransport(configured);
});

describe('the generated client on the fetch transport', () => {
  it('repeats array query parameters and sends the bearer without cookies', async () => {
    const page = { data: [], pagination: { limit: 20, offset: 0, total: 0 } };
    const send = vi.fn().mockResolvedValue(json(page));
    vi.stubGlobal('fetch', send);
    useBearerTransport();

    const result = await threadsControllerFindAll({
      workspaceIds: ['a', 'b'],
      limit: 20,
    });

    expect(result).toEqual(page);
    const [url, init] = send.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      'https://core.test/api/threads?workspaceIds=a&workspaceIds=b&limit=20',
    );
    expect(init.method).toBe('GET');
    expect(init.credentials).toBe('omit');
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer pane');
  });

  it('sends a JSON body with its content type and passes the abort signal', async () => {
    const send = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', send);
    useBearerTransport();
    const controller = new AbortController();

    await threadsControllerUpdateTitle(
      'thread-1',
      { title: 'Haushalt' },
      { signal: controller.signal },
    );

    const [url, init] = send.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://core.test/api/threads/thread-1/title');
    expect(init.method).toBe('PATCH');
    expect(init.body).toBe(JSON.stringify({ title: 'Haushalt' }));
    expect(new Headers(init.headers).get('Content-Type')).toBe(
      'application/json',
    );
    expect(init.signal).toBe(controller.signal);
  });

  it('rejects with the backend error code', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(json({ code: 'THREAD_NOT_FOUND' }, 404)),
    );
    useBearerTransport();

    const error = await threadsControllerUpdateTitle('missing', {
      title: 'x',
    }).catch((cause: unknown) => cause);

    expect(isApiError(error) && error.code).toBe('THREAD_NOT_FOUND');
    expect(isApiError(error) && error.status).toBe(404);
  });
});
