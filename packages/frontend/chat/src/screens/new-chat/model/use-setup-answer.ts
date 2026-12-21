import { useState } from 'react';

/**
 * Saves a setup step's answer, then moves on. A failed save keeps the step on
 * screen with its controls enabled again; the host reports the error.
 */
export function useSetupAnswer<T>(
  save: (answer: T) => Promise<void>,
  onDone: () => void,
) {
  const [saving, setSaving] = useState(false);
  async function submit(answer: T) {
    setSaving(true);
    try {
      await save(answer);
      onDone();
    } catch {
      setSaving(false);
    }
  }
  return { saving, submit: (answer: T) => void submit(answer) };
}
