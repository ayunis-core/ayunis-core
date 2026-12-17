import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, isApiError } from './api-error';
import { createApiTransport } from './create-api-transport';

afterEach(() => vi.unstubAllGlobals());

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function bearerTransport(overrides: {
  refresh?: () => Promise<void>;
  onUnauthorized?: () => void;
  header?: () => string;
}) {
  return createApiTransport({
    baseUrl: '/api',
    credentials: 'omit',
    authorization: {
      getHeader: overrides.header ?? (() => 'Bearer token'),
      refresh: overrides.refresh,
      onUnauthorized: overrides.onUnauthorized,
    },
  });
}

describe('transport.request', () => {
  it('returns the parsed JSON body and sends the bearer to the base URL', async () => {
    const send = vi.fn().mockResolvedValue(json({ id: 'thread-1' }));
    vi.stubGlobal('fetch', send);

    const result = await bearerTransport({}).request<{ id: string }>(
      '/threads/thread-1',
    );

    expect(result).toEqual({ id: 'thread-1' });
    expect(send.mock.calls[0][0]).toBe('/api/threads/thread-1');
    expect(
      new Headers(send.mock.calls[0][1].headers).get('Authorization'),
    ).toBe('Bearer token');
    expect(send.mock.calls[0][1].credentials).toBe('omit');
  });

  it('resolves undefined for a response without content', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(null, { status: 204 })),
    );

    await expect(
      bearerTransport({}).request('/threads/thread-1', { method: 'DELETE' }),
    ).resolves.toBeUndefined();
  });

  it('resolves undefined for an empty 201 without a content type', async () => {
    const response = new Response(null, { status: 201 });
    response.headers.delete('Content-Type');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));

    await expect(
      bearerTransport({}).request('/threads', { method: 'POST' }),
    ).resolves.toBeUndefined();
  });

  it('returns a blob for a non-JSON body', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response('audio', { headers: { 'Content-Type': 'audio/mpeg' } }),
        ),
    );

    const result = await bearerTransport({}).request<Blob>('/speech');

    expect(result).toBeInstanceOf(Blob);
    await expect(result.text()).resolves.toBe('audio');
  });

  it('throws an ApiError carrying the status, backend code and body', async () => {
    const body = { code: 'THREAD_NOT_FOUND', message: 'Thread not found' };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(body, 404)));

    const error = await bearerTransport({})
      .request('/threads/missing')
      .catch((cause: unknown) => cause);

    expect(error).toBeInstanceOf(ApiError);
    expect(isApiError(error)).toBe(true);
    expect(error).toMatchObject({
      status: 404,
      code: 'THREAD_NOT_FOUND',
      body,
    });
  });

  it('throws an ApiError without a code when the error body is not JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(new Response('<html>413</html>', { status: 413 })),
    );

    const error = await bearerTransport({})
      .request('/sources')
      .catch((cause: unknown) => cause);

    expect(error).toMatchObject({ status: 413, code: undefined });
    expect(isApiError(error)).toBe(true);
  });

  it('retries once with the refreshed bearer after a 401', async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce(json({ code: 'UNAUTHORIZED' }, 401))
      .mockResolvedValueOnce(json({ ok: true }));
    vi.stubGlobal('fetch', send);
    let header = 'Bearer expired';
    const onUnauthorized = vi.fn();

    const result = await bearerTransport({
      header: () => header,
      refresh: async () => {
        header = 'Bearer refreshed';
      },
      onUnauthorized,
    }).request('/threads');

    expect(result).toEqual({ ok: true });
    expect(send).toHaveBeenCalledTimes(2);
    expect(
      new Headers(send.mock.calls[1][1].headers).get('Authorization'),
    ).toBe('Bearer refreshed');
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('reports unauthorized and throws a 401 ApiError when the refreshed bearer is rejected too', async () => {
    const send = vi
      .fn()
      .mockImplementation(() =>
        Promise.resolve(json({ code: 'UNAUTHORIZED' }, 401)),
      );
    vi.stubGlobal('fetch', send);
    const onUnauthorized = vi.fn();

    const error = await bearerTransport({
      refresh: () => Promise.resolve(),
      onUnauthorized,
    })
      .request('/threads')
      .catch((cause: unknown) => cause);

    expect(send).toHaveBeenCalledTimes(2);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(error).toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
  });

  it('propagates a failed refresh instead of the 401', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(json({ code: 'UNAUTHORIZED' }, 401)),
    );
    const failure = new Error('refresh failed');

    await expect(
      bearerTransport({ refresh: () => Promise.reject(failure) }).request(
        '/threads',
      ),
    ).rejects.toBe(failure);
  });

  it('rejects with the abort reason when the request is cancelled', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new DOMException('Aborted', 'AbortError'))),
    );
    const controller = new AbortController();
    controller.abort();

    const error = await bearerTransport({})
      .request('/threads', { signal: controller.signal })
      .catch((cause: unknown) => cause);

    expect(isApiError(error)).toBe(false);
    expect((error as Error).name).toBe('AbortError');
  });
});
