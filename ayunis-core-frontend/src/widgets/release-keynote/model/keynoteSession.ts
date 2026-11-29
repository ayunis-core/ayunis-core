import { useSyncExternalStore } from 'react';

/**
 * Whether this session's keynote question is settled, so the product update
 * announcement opens only when no keynote did: two reveals at once is one too
 * many.
 */
export type KeynoteSessionStatus = 'pending' | 'none' | 'shown';

interface KeynoteSession {
  status: KeynoteSessionStatus;
  replayKey: string | null;
}

let session: KeynoteSession = { status: 'pending', replayKey: null };
const listeners = new Set<() => void>();

function update(next: Partial<KeynoteSession>) {
  session = { ...session, ...next };
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function settleKeynoteSession(status: 'none' | 'shown') {
  if (session.status === 'pending') update({ status });
}

export function replayReleaseKeynote(key: string) {
  update({ replayKey: key });
}

export function clearKeynoteReplay() {
  update({ replayKey: null });
}

export function useKeynoteSession(): KeynoteSession {
  return useSyncExternalStore(subscribe, () => session);
}
