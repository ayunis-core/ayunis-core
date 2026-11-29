import type { ReleaseKeynote } from '@/widgets/release-keynote/model/release-keynote';

export function newestKeynote(
  keynotes: readonly ReleaseKeynote[],
): ReleaseKeynote | undefined {
  return [...keynotes].sort((a, b) =>
    b.publishedAt.localeCompare(a.publishedAt),
  )[0];
}

/**
 * Only the newest keynote published after the user joined counts: once it is
 * seen, older ones never play one after another.
 */
export function pickDueKeynote(
  keynotes: readonly ReleaseKeynote[],
  state: { joinedAt: string; seenKeys: readonly string[] },
): ReleaseKeynote | null {
  const joinedAt = new Date(state.joinedAt).getTime();
  const newest = newestKeynote(
    keynotes.filter(
      (keynote) => new Date(keynote.publishedAt).getTime() > joinedAt,
    ),
  );
  if (!newest || state.seenKeys.includes(newest.key)) return null;
  return newest;
}
