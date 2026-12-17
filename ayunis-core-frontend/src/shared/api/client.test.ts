import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApiTransport, getApiTransport } from '@/shared/api/transport';
import { threadsControllerFindAll } from './endpoints';
import {
  configureAppApi,
  isRetryingThroughDeployGap,
  shouldRetryQuery,
} from './client';

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  configureAppApi(
    createApiTransport({
      baseUrl: 'http://localhost:3000/api',
      credentials: 'include',
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

function json(status: number) {
  return new Response(JSON.stringify('ok'), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function respondWith(statuses: number[]) {
  fetchMock.mockImplementation(() => {
    const call = fetchMock.mock.calls.length - 1;
    return Promise.resolve(json(statuses[Math.min(call, statuses.length - 1)]));
  });
  return fetchMock.mock.calls;
}

function get(path: string, init?: RequestInit) {
  return getApiTransport().request(path, init);
}

function sentInit(call = 0): RequestInit {
  return fetchMock.mock.calls[call][1] ?? {};
}

describe('deploy-gap retry', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('retries a GET through a gateway error until the backend is back', async () => {
    const calls = respondWith([502, 503, 504, 200]);

    const request = get('/threads');
    await vi.runAllTimersAsync();

    await expect(request).resolves.toBe('ok');
    expect(calls).toHaveLength(4);
  });

  it('gives up after covering roughly thirty seconds', async () => {
    const calls = respondWith([502]);

    const request = get('/threads');
    const settled = expect(request).rejects.toMatchObject({ status: 502 });
    await vi.advanceTimersByTimeAsync(30_000);
    expect(calls.length).toBeLessThan(7);
    await vi.runAllTimersAsync();

    await settled;
    expect(calls).toHaveLength(7);
  });

  it('does not retry writes, which may already have reached the backend', async () => {
    const calls = respondWith([502, 200]);

    const request = get('/threads', { method: 'POST' });
    const settled = expect(request).rejects.toMatchObject({ status: 502 });
    await vi.runAllTimersAsync();

    await settled;
    expect(calls).toHaveLength(1);
  });

  it.each([500, 404])(
    'does not retry a GET failing with %i',
    async (status) => {
      const calls = respondWith([status, 200]);

      const request = get('/threads');
      const settled = expect(request).rejects.toMatchObject({ status });
      await vi.runAllTimersAsync();

      await settled;
      expect(calls).toHaveLength(1);
    },
  );

  it('reports a deploy-gap retry only while one is in flight', async () => {
    respondWith([502, 200]);
    expect(isRetryingThroughDeployGap()).toBe(false);

    const request = get('/threads');
    await vi.advanceTimersByTimeAsync(0);
    expect(isRetryingThroughDeployGap()).toBe(true);
    await vi.runAllTimersAsync();

    await expect(request).resolves.toBe('ok');
    expect(isRetryingThroughDeployGap()).toBe(false);
  });

  it('clears the deploy-gap retry once retries are exhausted', async () => {
    respondWith([502]);

    const request = get('/threads');
    const settled = expect(request).rejects.toMatchObject({ status: 502 });
    await vi.runAllTimersAsync();

    await settled;
    expect(isRetryingThroughDeployGap()).toBe(false);
  });

  it('stops retrying once the request is aborted', async () => {
    const calls = respondWith([502, 200]);
    const controller = new AbortController();

    const request = get('/threads', { signal: controller.signal });
    const settled = expect(request).rejects.toMatchObject({ status: 502 });
    await vi.advanceTimersByTimeAsync(0);
    controller.abort();
    await vi.runAllTimersAsync();

    await settled;
    expect(calls).toHaveLength(1);
  });
});

describe('bearer transport', () => {
  let token = 'access-1';
  const refreshRejected = vi.fn(async (_token: string) => {
    token = 'access-2';
  });

  beforeEach(() => {
    token = 'access-1';
    configureAppApi(
      createApiTransport({
        baseUrl: 'http://localhost:3000/api',
        credentials: 'omit',
        authorization: {
          getHeader: async () => `Bearer ${token}`,
          refresh: (header) => refreshRejected(header.replace(/^Bearer /, '')),
        },
      }),
    );
  });

  afterEach(() => refreshRejected.mockClear());

  function sentAuthorization(call: number) {
    return new Headers(sentInit(call).headers).get('Authorization');
  }

  it('sends the pane token and no cookies, so a browser session cannot leak into the pane', async () => {
    respondWith([200]);

    await get('/threads');

    expect(sentInit().credentials).toBe('omit');
    expect(sentAuthorization(0)).toBe('Bearer access-1');
  });

  it('refreshes a rejected pane token once and retries with the new one', async () => {
    respondWith([401, 200]);

    await get('/threads');

    expect(refreshRejected).toHaveBeenCalledWith('access-1');
    expect(sentAuthorization(1)).toBe('Bearer access-2');
  });

  it('gives up when the refreshed token is rejected too', async () => {
    respondWith([401]);

    await expect(get('/threads')).rejects.toMatchObject({ status: 401 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('web session', () => {
  it('uses the existing Web session for local generated requests', async () => {
    const calls = respondWith([200]);

    await expect(threadsControllerFindAll()).resolves.toBe('ok');

    expect(calls).toHaveLength(1);
    expect(calls[0][0]).toBe('http://localhost:3000/api/threads');
    expect(sentInit().credentials).toBe('include');
    expect(new Headers(sentInit().headers).get('Authorization')).toBeNull();
  });
});

describe('shouldRetryQuery', () => {
  it.each([502, 503, 504, 404])('does not retry status %i', (status) => {
    expect(shouldRetryQuery(0, { status })).toBe(false);
  });

  it('retries other failures up to three times', () => {
    expect(shouldRetryQuery(2, { status: 500 })).toBe(true);
    expect(shouldRetryQuery(3, { status: 500 })).toBe(false);
    expect(shouldRetryQuery(0, new Error('network'))).toBe(true);
  });
});
