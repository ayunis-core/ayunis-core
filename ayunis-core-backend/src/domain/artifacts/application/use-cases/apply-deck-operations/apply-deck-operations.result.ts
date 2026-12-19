import type { ArtifactVersion } from 'src/domain/artifacts/domain/artifact-version.entity';
import type { DeckChanges } from 'src/domain/artifacts/domain/value-objects/deck-content';

export interface ApplyDeckOperationsResult {
  readonly version: ArtifactVersion;
  /** The new version's slides, in order. */
  readonly slideIds: string[];
  readonly changes: DeckChanges;
}
