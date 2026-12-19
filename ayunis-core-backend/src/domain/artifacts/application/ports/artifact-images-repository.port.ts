import type { UUID } from 'crypto';
import type { ArtifactImage } from 'src/domain/artifacts/domain/artifact-image.entity';
import type { ArtifactImageChanges } from 'src/domain/artifacts/application/models/artifact-image-binding.model';

/**
 * Images of an artifact. Callers check access to the artifact first; these
 * methods do not.
 */
export abstract class ArtifactImagesRepository {
  /** In binding order. */
  abstract findByArtifactId(artifactId: UUID): Promise<ArtifactImage[]>;
  abstract findByName(
    artifactId: UUID,
    name: string,
  ): Promise<ArtifactImage | null>;
  /** Joins the ambient transaction, so it commits with the version it belongs to. */
  abstract applyChanges(
    artifactId: UUID,
    changes: ArtifactImageChanges,
  ): Promise<void>;
}
