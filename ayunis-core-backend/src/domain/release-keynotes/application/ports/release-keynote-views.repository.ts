import type { UUID } from 'crypto';
import type { ReleaseKeynoteState } from 'src/domain/release-keynotes/application/models/release-keynote-state';

export abstract class ReleaseKeynoteViewsRepository {
  abstract findStateForUser(userId: UUID): Promise<ReleaseKeynoteState>;

  /** Does nothing for a keynote the user has seen before. */
  abstract markSeen(userId: UUID, keynoteKey: string): Promise<void>;
}
