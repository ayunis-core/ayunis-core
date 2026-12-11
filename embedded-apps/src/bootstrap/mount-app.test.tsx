import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import i18next from 'i18next';
import { defineApp } from './define-app';
import { mountApp } from './mount-app';

const handles: ReturnType<typeof mountApp>[] = [];
afterEach(async () => {
  await act(async () =>
    handles.splice(0).forEach((handle) => handle.dispose()),
  );
});
function start(
  auth = vi.fn(() => ({ i18n: i18next.createInstance(), dispose: vi.fn() })),
) {
  const app = defineApp({
    id: 'example',
    auth,
    render: () => <div data-testid="mounted" />,
  });
  const container = document.createElement('div');
  const handle = mountApp({ app, container });
  handles.push(handle);
  return { ...handle, container, auth };
}
describe('mount lifecycle', () => {
  it('unmounts and releases its runtime exactly once without signing out', async () => {
    const handle = start();
    await act(() => handle.ready);
    expect(
      handle.container.querySelector('[data-testid="mounted"]'),
    ).not.toBeNull();
    await act(async () => {
      handle.dispose();
      handle.dispose();
    });
    expect(handle.container.childNodes).toHaveLength(0);
    expect(handle.auth.mock.results[0].value.dispose).toHaveBeenCalledTimes(1);
    const next = start();
    await act(() => next.ready);
  });
  it('releases a partially initialized runtime after disposal during async auth', async () => {
    let complete!: (runtime: {
      i18n: typeof i18next;
      dispose: () => void;
    }) => void;
    const dispose = vi.fn();
    const app = defineApp({
      id: 'delayed',
      auth: () =>
        new Promise<{ i18n: typeof i18next; dispose: () => void }>(
          (resolve) => {
            complete = resolve;
          },
        ),
      render: () => null,
    });
    const handle = mountApp({ app, container: document.createElement('div') });
    handles.push(handle);
    await Promise.resolve();
    handle.dispose();
    expect(() => start()).toThrow('Dispose');
    complete({ i18n: i18next, dispose });
    await handle.ready;
    expect(dispose).toHaveBeenCalledTimes(1);
  });
  it('rejects concurrent mounts before they can replace another principal transport', async () => {
    const handle = start();
    await act(() => handle.ready);
    expect(() => start()).toThrow('Dispose');
  });
  it('releases its mount lease after failed startup', async () => {
    const app = defineApp({
      id: 'broken',
      auth: () => {
        throw new Error('startup');
      },
      render: () => null,
    });
    const handle = mountApp({ app, container: document.createElement('div') });
    handles.push(handle);
    await expect(handle.ready).rejects.toThrow('startup');
    const next = start();
    await act(() => next.ready);
  });
});

it('cannot release a newer mount when an older initializer rejects after disposal', async () => {
  let reject!: (error: Error) => void;
  const app = defineApp({
    id: 'rejecting',
    auth: () =>
      new Promise<{ i18n: typeof i18next; dispose: () => void }>(
        (_resolve, fail) => {
          reject = fail;
        },
      ),
    render: () => null,
  });
  const first = mountApp({ app, container: document.createElement('div') });
  handles.push(first);
  const failure = expect(first.ready).rejects.toThrow('failed');
  await Promise.resolve();
  reject(new Error('failed'));
  await Promise.resolve();
  first.dispose();
  const second = start();
  await failure;
  await act(() => second.ready);
  expect(() => start()).toThrow('Dispose');
});
