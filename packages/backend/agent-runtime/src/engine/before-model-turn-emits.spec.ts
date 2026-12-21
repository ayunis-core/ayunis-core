import { describe, expect, it } from 'vitest';

import type { RunEvent } from '../contracts/event';
import type { Hook } from '../contracts/hook';
import { MockProvider, textTurn } from '../providers/mock/mock-provider';
import { run } from './run';
import { baseInput } from './test-helpers';

const FALLBACK_RELEASE_MS = 200;

interface Gate {
  promise: Promise<void>;
  release: (by: string) => void;
  releasedBy?: string;
}

const createGate = (): Gate => {
  let resolve: () => void = () => undefined;
  const gate: Gate = {
    promise: new Promise((r) => (resolve = r)),
    release: (by) => {
      gate.releasedBy ??= by;
      resolve();
    },
  };
  return gate;
};

const describeEvent = (event: RunEvent): string =>
  event.type === 'custom' ? `custom:${event.name}` : event.type;

describe('beforeModelTurn hook emits', () => {
  it('streams events a hook emits while the hook is still awaiting', async () => {
    const gate = createGate();
    const hook: Hook = {
      name: 'slow-before-turn',
      beforeModelTurn: async (ctx) => {
        ctx.emit({ name: 'first', data: {} });
        await Promise.resolve();
        ctx.emit({ name: 'second', data: {} });
        await gate.promise;
        ctx.emit({ name: 'third', data: {} });
      },
    };
    const model = new MockProvider([textTurn('Hello')]);
    const fallback = setTimeout(
      () => gate.release('timer'),
      FALLBACK_RELEASE_MS,
    );

    const events: string[] = [];
    for await (const event of run(baseInput(model, { hooks: [hook] }))) {
      events.push(describeEvent(event));
      if (events.includes('custom:second')) gate.release('consumer');
    }
    clearTimeout(fallback);

    expect(gate.releasedBy).toBe('consumer');
    expect(events).toEqual([
      'run_start',
      'custom:first',
      'custom:second',
      'custom:third',
      'text_delta',
      'text_delta',
      'assistant_message',
      'run_end',
    ]);
  });

  it('ends as aborted without losing emits when the run is aborted while the hook awaits', async () => {
    const controller = new AbortController();
    const hook: Hook = {
      name: 'abortable-before-turn',
      beforeModelTurn: async (ctx) => {
        ctx.emit({ name: 'started', data: {} });
        await new Promise<void>((resolve) =>
          controller.signal.addEventListener('abort', () => resolve(), {
            once: true,
          }),
        );
        ctx.emit({ name: 'failed', data: {} });
      },
    };
    const model = new MockProvider([textTurn('never reached')]);

    const events: string[] = [];
    for await (const event of run(
      baseInput(model, { hooks: [hook], signal: controller.signal }),
    )) {
      events.push(describeEvent(event));
      if (events.includes('custom:started')) controller.abort();
    }

    expect(events).toEqual([
      'run_start',
      'custom:started',
      'custom:failed',
      'run_end',
    ]);
    expect(model.requests).toHaveLength(0);
  });

  it('finishes the before-turn hook before finalizing the turn when the consumer stops reading', async () => {
    const gate = createGate();
    const phases: string[] = [];
    const hook: Hook = {
      name: 'slow-before-turn',
      beforeModelTurn: async (ctx) => {
        ctx.emit({ name: 'started', data: {} });
        await gate.promise;
        phases.push('beforeModelTurn:done');
        throw new Error('hook failed after the consumer left');
      },
      afterModelTurn: (ctx) => {
        phases.push(`afterModelTurn:${ctx.outcome.type}`);
      },
      runEnd: (ctx) => {
        phases.push(`runEnd:${ctx.status}`);
      },
    };
    const model = new MockProvider([textTurn('never reached')]);
    const iterator = run(baseInput(model, { hooks: [hook] }))[
      Symbol.asyncIterator
    ]();

    await iterator.next();
    const started = await iterator.next();
    expect(started.value).toMatchObject({ type: 'custom', name: 'started' });
    const closing = iterator.return?.();
    gate.release('test');
    await closing;

    expect(phases).toEqual([
      'beforeModelTurn:done',
      'afterModelTurn:consumer_abandoned',
      'runEnd:aborted',
    ]);
    expect(model.requests).toHaveLength(0);
  });
});
