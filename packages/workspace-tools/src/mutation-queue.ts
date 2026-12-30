/**
 * Serializes mutations of the same canonical file. Mutations of different
 * files run independently. A queued task holds its file until the task
 * itself settles, even if its caller stopped waiting because of an abort.
 */
export class FileMutationQueue {
  private readonly tails = new Map<string, Promise<void>>();

  run<T>(key: string, task: () => Promise<T>): Promise<T> {
    const previous = this.tails.get(key) ?? Promise.resolve();
    const result = previous.then(task);
    const tail = result.then(
      () => undefined,
      () => undefined,
    );
    this.tails.set(key, tail);
    void tail.then(() => {
      if (this.tails.get(key) === tail) this.tails.delete(key);
    });
    return result;
  }
}

/** Shared by every tool set in the process, so concurrent runs serialize too. */
export const sharedFileMutationQueue = new FileMutationQueue();

/**
 * Resolves with the task's result, or with `undefined` as soon as the signal
 * aborts. The task keeps running (and keeps its queue slot) until it settles.
 */
export function untilSettledOrAborted<T>(
  task: Promise<T>,
  signal: AbortSignal | undefined,
): Promise<{ value: T } | undefined> {
  if (signal === undefined) return task.then((value) => ({ value }));
  if (signal.aborted) {
    task.catch(() => undefined);
    return Promise.resolve(undefined);
  }
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      task.catch(() => undefined);
      resolve(undefined);
    };
    signal.addEventListener('abort', onAbort, { once: true });
    task.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve({ value });
      },
      (error: unknown) => {
        signal.removeEventListener('abort', onAbort);
        reject(error instanceof Error ? error : new Error(String(error)));
      },
    );
  });
}
