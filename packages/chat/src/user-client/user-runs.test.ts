import { afterEach, expect, it, vi } from 'vitest';
import { createUserRuns } from './user-runs';

afterEach(() => vi.unstubAllGlobals());

it('preserves empty text and omits absent multipart data through the configured transport', async () => {
  const fetch = vi.fn((_url: string, _init?: RequestInit) =>
    Promise.resolve(new Response()),
  );
  vi.stubGlobal('fetch', fetch);
  const controller = new AbortController();
  await createUserRuns().send(
    { threadId: 'thread', text: '', streaming: true },
    controller.signal,
  );

  const [url, init] = fetch.mock.calls[0];
  expect(url).toBe('http://localhost:3000/api/runs/send-message');
  expect(init?.signal).toBe(controller.signal);
  expect([...(init?.body as FormData).entries()]).toEqual([
    ['threadId', 'thread'],
    ['text', ''],
    ['streaming', 'true'],
  ]);
});
