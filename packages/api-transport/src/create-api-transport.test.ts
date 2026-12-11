import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApiTransport } from './create-api-transport';

afterEach(() => vi.unstubAllGlobals());

describe('HTTP transport isolation', () => {
  it('keeps bearer credentials out of the independent cookie transport', async () => {
    const send = vi.fn().mockResolvedValue(new Response('{}'));
    vi.stubGlobal('fetch', send);
    const web = createApiTransport({
      baseUrl: '/web',
      credentials: 'include',
    });
    const pane = createApiTransport({
      baseUrl: '/pane',
      credentials: 'omit',
      authorization: { getHeader: () => 'Bearer pane' },
    });
    await pane.fetch('/threads');
    await web.fetch('/threads');
    expect(
      new Headers(send.mock.calls[0][1].headers).get('Authorization'),
    ).toBe('Bearer pane');
    expect(send.mock.calls[0][1].credentials).toBe('omit');
    expect(
      new Headers(send.mock.calls[1][1].headers).get('Authorization'),
    ).toBeNull();
    expect(send.mock.calls[1][1].credentials).toBe('include');
  });

  it('retries once with the refreshed bearer without changing the other client', async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce(new Response('', { status: 401 }))
      .mockResolvedValueOnce(new Response('{}'));
    vi.stubGlobal('fetch', send);
    let header = 'Bearer expired';
    const pane = createApiTransport({
      baseUrl: '/api',
      credentials: 'omit',
      authorization: {
        getHeader: () => header,
        refresh: async () => {
          header = 'Bearer refreshed';
        },
      },
    });
    await pane.fetch('/threads');
    expect(send).toHaveBeenCalledTimes(2);
    expect(
      new Headers(send.mock.calls[0][1].headers).get('Authorization'),
    ).toBe('Bearer expired');
    expect(
      new Headers(send.mock.calls[1][1].headers).get('Authorization'),
    ).toBe('Bearer refreshed');
  });
});
