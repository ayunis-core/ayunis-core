import { setTimeout as delay } from 'node:timers/promises';
import { expect, it } from 'vitest';
import type { ModelCallOutcomeSnapshot } from '../contracts/hook';
import { run } from './run';

it('measures the time to the first chunk, not to the end of the answer', async () => {
  let outcome: ModelCallOutcomeSnapshot | undefined;
  const events = run({
    instructions: 'Answer briefly.',
    messages: [{ role: 'user', content: [{ type: 'text', text: 'Hello' }] }],
    model: {
      name: 'slow-provider',
      async *stream() {
        await delay(50);
        yield { textDelta: 'Hel' };
        await delay(200);
        yield { textDelta: 'lo', finishReason: 'stop' };
      },
    },
    hooks: [
      {
        name: 'capture',
        afterModelCall: (ctx) => {
          outcome = ctx.outcome;
        },
      },
    ],
  });
  const seen: string[] = [];
  for await (const event of events) seen.push(event.type);

  expect(seen.at(-1)).toBe('run_end');
  expect(outcome?.responseStartMs).toBeGreaterThanOrEqual(45);
  expect(outcome?.responseStartMs).toBeLessThan(200);
  expect(outcome?.durationMs).toBeGreaterThanOrEqual(240);
});
