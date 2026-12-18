import type { WordSourceRange } from '@/features/word-document/host/word-document';

const MAX_SELECTION_SNAPSHOTS = 20;

export interface WordSelectionSnapshot {
  readonly id: string;
  readonly fingerprint: string;
  readonly source: WordSourceRange;
}

export function createWordSelectionSnapshots() {
  const snapshots = new Map<string, WordSelectionSnapshot>();

  function release(snapshot: WordSelectionSnapshot) {
    snapshots.delete(snapshot.id);
    void snapshot.source.release().catch(() => undefined);
  }

  return {
    capture(snapshot: WordSelectionSnapshot) {
      if (snapshots.size === MAX_SELECTION_SNAPSHOTS) {
        const oldest = snapshots.values().next().value;
        if (oldest) release(oldest);
      }
      snapshots.set(snapshot.id, snapshot);
    },
    get: (id: string) => snapshots.get(id),
    clear(this: void) {
      for (const snapshot of snapshots.values()) release(snapshot);
    },
  };
}

export type WordSelectionSnapshots = ReturnType<
  typeof createWordSelectionSnapshots
>;

export async function fingerprintWordContent(content: string): Promise<string> {
  const hash = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(content),
  );
  return Array.from(new Uint8Array(hash), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}
