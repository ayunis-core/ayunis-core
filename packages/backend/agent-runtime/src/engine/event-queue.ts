import type { CustomEventInput, RunEventPayload } from '../contracts/event';

/**
 * Buffer between push-style emitters (hooks, tools) and the pull-style run
 * generator. The loop drains it after every step so hook/tool emits
 * interleave with streamed events in order.
 */
export class EmitBuffer {
  private buffer: CustomEventInput[] = [];
  private notifyPush?: () => void;

  push(event: CustomEventInput): void {
    this.buffer.push(event);
    this.notifyPush?.();
  }

  drain(): CustomEventInput[] {
    const drained = this.buffer;
    this.buffer = [];
    return drained;
  }

  nextPush(): Promise<void> {
    if (this.buffer.length > 0) return Promise.resolve();
    return new Promise((resolve) => {
      this.notifyPush = () => {
        this.notifyPush = undefined;
        resolve();
      };
    });
  }
}

export function* drainEmits(state: {
  emits: EmitBuffer;
}): Generator<RunEventPayload> {
  for (const event of state.emits.drain()) {
    yield { type: 'custom', name: event.name, data: event.data };
  }
}

/**
 * Yields emits as soon as they are pushed while `task` runs, then settles
 * like `task`. Closing the generator early still waits for `task`, so
 * whatever runs after the phase never overlaps it.
 */
export async function* drainEmitsUntil(
  state: { emits: EmitBuffer },
  task: Promise<void>,
): AsyncGenerator<RunEventPayload> {
  const settled = task.then(
    () => true,
    () => true,
  );
  try {
    let done = false;
    while (!done) {
      done = await Promise.race([
        settled,
        state.emits.nextPush().then(() => false),
      ]);
      yield* drainEmits(state);
    }
  } finally {
    await settled;
  }
  await task;
}
