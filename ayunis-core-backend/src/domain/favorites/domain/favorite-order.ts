import type { UUID } from 'crypto';
import type { Favorite } from './favorite.entity';

/**
 * Puts the requested favorites first and numbers all of them from 0. Unknown
 * and repeated ids are ignored; favorites left out keep their order at the end.
 */
export function reorderFavorites(
  current: Favorite[],
  requestedIds: UUID[],
): Favorite[] {
  const byId = new Map(current.map((favorite) => [favorite.id, favorite]));
  const requested = [...new Set(requestedIds)].flatMap(
    (id) => byId.get(id) ?? [],
  );
  const moved = new Set(requested);
  const ordered = [
    ...requested,
    ...current.filter((favorite) => !moved.has(favorite)),
  ];
  ordered.forEach((favorite, position) => {
    favorite.position = position;
  });
  return ordered;
}
