import { useRef, useState } from 'react';

export type ReviewStep<Prepared, Feedback> =
  { readonly prepared: Prepared } | { readonly feedback: Feedback };

/**
 * Review reads the workbook and shows the planned change; only an explicit
 * apply of that reviewed change writes. One action runs at a time.
 */
export function useReviewedChange<Prepared, Feedback>(
  review: () => Promise<ReviewStep<Prepared, Feedback>>,
  apply: (prepared: Prepared) => Promise<Feedback>,
) {
  const [busy, setBusy] = useState<'preparing' | 'applying' | null>(null);
  const [prepared, setPrepared] = useState<Prepared | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const lock = useRef(false);
  const run = async (
    kind: 'preparing' | 'applying',
    task: () => Promise<void>,
  ) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(kind);
    setFeedback(null);
    try {
      await task();
    } finally {
      setBusy(null);
      lock.current = false;
    }
  };
  return {
    busy,
    prepared,
    feedback,
    review: () =>
      run('preparing', async () => {
        const step = await review();
        if ('prepared' in step) setPrepared(step.prepared);
        else setFeedback(step.feedback);
      }),
    apply: () => {
      if (!prepared) return;
      setPrepared(null);
      void run('applying', async () => setFeedback(await apply(prepared)));
    },
    cancel: () => setPrepared(null),
  };
}
