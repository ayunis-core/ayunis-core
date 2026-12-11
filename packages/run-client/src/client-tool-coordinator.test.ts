import { expect, it, vi } from 'vitest';
import { createDeferredClientTools } from './deferred-client-tools';
import {
  createClientToolCoordinator,
  createClientToolScope,
  type ClientToolCompletion,
  type ClientToolLifecycleOptions,
} from './client-tool-coordinator';
import type { ClientToolMessage } from './client-tool-messages';

const messages = [
  {
    id: 'assistant',
    createdAt: '2026-01-01',
    role: 'assistant',
    content: [{ type: 'tool_use', id: 'call', name: 'read', params: {} }],
  },
] as ClientToolMessage[];

function setup(execute: () => Promise<string>) {
  const deferredClientTools = createDeferredClientTools();
  const lifecycle = { deferredClientTools, isThreadRunActive: () => false };
  const options: ClientToolLifecycleOptions<AbortSignal, string> = {
    threadId: 'thread',
    messages,
    isStreaming: false,
    isCheckingForRun: false,
    dispatch: {
      registry: new Map([['read', { execute }]]),
      invoke: (invoke, call, signal) => invoke(call, signal),
      resumeOnOpen: () => true,
    },
    sendToolResult: vi.fn().mockResolvedValue(undefined),
  };
  return { lifecycle, options };
}

it('does not send a late client-tool result after its session ends', async () => {
  let finish!: (result: string) => void;
  const test = setup(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const coordinator = createClientToolCoordinator<AbortSignal, string>(
    test.lifecycle,
  );
  const session = new AbortController();
  const scope = createClientToolScope('thread', session.signal);
  let completion: ClientToolCompletion | null = null;
  const release = coordinator.mount(
    scope,
    { current: test.options },
    (next) => {
      completion = next;
    },
  );
  coordinator.dispatch(scope, test.options, completion);
  session.abort();
  finish('late result');
  await Promise.resolve();
  await Promise.resolve();
  expect(test.options.sendToolResult).not.toHaveBeenCalled();
  release?.();
});

it('allows only one view to claim a deferred client-tool continuation', async () => {
  const execute = vi.fn().mockResolvedValue('result');
  const test = setup(execute);
  const session = new AbortController();
  test.lifecycle.deferredClientTools.set('thread', {
    contextKey: undefined,
    callIds: new Set(['call']),
  });
  const views = [1, 2].map(() => {
    const coordinator = createClientToolCoordinator<AbortSignal, string>(
      test.lifecycle,
    );
    const scope = createClientToolScope('thread', session.signal);
    let completion: ClientToolCompletion | null = null;
    const release = coordinator.mount(
      scope,
      { current: test.options },
      (next) => {
        completion = next;
      },
    );
    return {
      dispatch: () => coordinator.dispatch(scope, test.options, completion),
      release,
    };
  });
  views.forEach((view) => view.dispatch());
  await vi.waitFor(() =>
    expect(test.options.sendToolResult).toHaveBeenCalledTimes(1),
  );
  expect(execute).toHaveBeenCalledTimes(1);
  views.forEach((view) => view.release?.());
});
