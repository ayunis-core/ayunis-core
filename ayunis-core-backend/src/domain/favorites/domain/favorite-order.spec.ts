import { randomUUID } from 'crypto';
import { Favorite } from './favorite.entity';
import { reorderFavorites } from './favorite-order';
import { FavoriteReferenceType } from './value-objects/favorite-reference-type.enum';

describe('reorderFavorites', () => {
  it('ignores unknown and repeated ids, so every favorite keeps exactly one position', () => {
    const [first, second, third] = [0, 1, 2].map(
      (position) =>
        new Favorite({
          userId: '11111111-1111-4111-8111-111111111111',
          referenceType: FavoriteReferenceType.Thread,
          referenceId: randomUUID(),
          position,
        }),
    );

    const ordered = reorderFavorites(
      [first, second, third],
      [third.id, randomUUID(), third.id],
    );

    expect(ordered.map(({ id }) => id)).toEqual([
      third.id,
      first.id,
      second.id,
    ]);
    expect(ordered.map(({ position }) => position)).toEqual([0, 1, 2]);
  });
});
