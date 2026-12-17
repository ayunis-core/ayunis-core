import type { UUID } from 'crypto';
import type { Paginated } from 'src/common/pagination/paginated.entity';
import type { Artifact } from 'src/domain/artifacts/domain/artifact.entity';
import type { ArtifactVersion } from 'src/domain/artifacts/domain/artifact-version.entity';
import type { ArtifactType } from 'src/domain/artifacts/domain/value-objects/artifact-type.enum';
import type { ArtifactDatasetChanges } from 'src/domain/artifacts/application/models/artifact-dataset-binding.model';
import type { ArtifactImageChanges } from 'src/domain/artifacts/application/models/artifact-image-binding.model';

export interface ArtifactsByWorkspaceListOptions {
  search?: string;
  type?: ArtifactType;
  limit: number;
  offset: number;
}

export abstract class ArtifactsRepository {
  abstract create(artifact: Artifact): Promise<Artifact>;
  abstract findById(id: UUID, userId: UUID): Promise<Artifact | null>;
  abstract findByThreadId(threadId: UUID, userId: UUID): Promise<Artifact[]>;
  abstract findByWorkspaceId(
    workspaceId: UUID,
    userId: UUID,
    options: ArtifactsByWorkspaceListOptions,
  ): Promise<Paginated<Artifact>>;
  abstract findByIdWithVersions(
    id: UUID,
    userId: UUID,
  ): Promise<Artifact | null>;
  /**
   * The artifacts among `ids` the user can access, each with only its current
   * version loaded; inaccessible and missing ids are left out.
   */
  abstract findWithCurrentVersionByIds(
    ids: readonly UUID[],
    userId: UUID,
  ): Promise<Artifact[]>;
  /** Null when the version does not exist. Callers check access first. */
  abstract findVersionDatasetNames(
    artifactId: UUID,
    versionNumber: number,
  ): Promise<string[] | null>;
  abstract addVersion(version: ArtifactVersion): Promise<ArtifactVersion>;
  abstract updateCurrentVersionNumber(
    artifactId: UUID,
    versionNumber: number,
  ): Promise<void>;
  /**
   * Atomically adds a version and updates the artifact row.
   * Each call runs in its own transaction so that a unique-constraint failure
   * does not poison the caller's transaction context.
   *
   * Dataset and image changes are written in the same transaction.
   *
   * @throws ArtifactVersionConflictError when the version number already exists
   * or when the artifact was concurrently modified.
   */
  abstract addVersionAndUpdateArtifact(params: {
    version: ArtifactVersion;
    expectedCurrentVersionNumber: number;
    letterheadId?: UUID | null;
    datasetChanges?: ArtifactDatasetChanges;
    imageChanges?: ArtifactImageChanges;
  }): Promise<ArtifactVersion>;
  abstract updateLetterheadId(
    artifactId: UUID,
    letterheadId: UUID | null,
  ): Promise<void>;
  abstract delete(id: UUID): Promise<void>;
}
