import { abortError } from '@/widgets/jsx-artifact-renderer/lib/checkFrame';

function whenVisible(signal: AbortSignal): Promise<void> {
  if (document.visibilityState === 'visible') return Promise.resolve();
  return new Promise((resolve, reject) => {
    const done = () => {
      document.removeEventListener('visibilitychange', onChange);
      signal.removeEventListener('abort', onAbort);
    };
    const onChange = () => {
      if (document.visibilityState !== 'visible') return;
      done();
      resolve();
    };
    const onAbort = () => {
      done();
      reject(abortError());
    };
    document.addEventListener('visibilitychange', onChange);
    signal.addEventListener('abort', onAbort);
  });
}

/**
 * A hidden tab paints no frames, so a preview rendered there comes out empty
 * or never finishes its screenshot. The check renders while the tab is
 * visible and starts over when the tab is hidden before it is done.
 */
export async function renderWhileVisible<T>(
  render: (signal: AbortSignal) => Promise<T>,
  signal: AbortSignal,
): Promise<T> {
  for (;;) {
    await whenVisible(signal);
    const attempt = new AbortController();
    const stop = () => attempt.abort();
    const onHidden = () => {
      if (document.visibilityState !== 'visible') stop();
    };
    signal.addEventListener('abort', stop);
    document.addEventListener('visibilitychange', onHidden);
    try {
      return await render(attempt.signal);
    } catch (error) {
      if (signal.aborted || !attempt.signal.aborted) throw error;
    } finally {
      signal.removeEventListener('abort', stop);
      document.removeEventListener('visibilitychange', onHidden);
    }
  }
}
