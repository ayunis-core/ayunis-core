import { randomUUID } from 'crypto';
import {
  isSameResourceOwner,
  type ResourceOwnerRef,
} from 'src/domain/ownership/domain/resource-owner';

describe(isSameResourceOwner.name, () => {
  const id = randomUUID();
  const otherId = randomUUID();
  const ownersOf = (ownerId: typeof id): ResourceOwnerRef[] => [
    { type: 'personal', userId: ownerId },
    { type: 'workspace', workspaceId: ownerId },
    { type: 'team', teamId: ownerId },
    { type: 'org', orgId: ownerId },
  ];

  it('matches only the same type with the same ID', () => {
    const owners = [...ownersOf(id), ...ownersOf(otherId)];

    for (const [i, left] of owners.entries()) {
      expect(owners.map((right) => isSameResourceOwner(left, right))).toEqual(
        owners.map((_, j) => i === j),
      );
    }
  });
});
