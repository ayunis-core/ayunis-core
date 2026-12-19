import type { UUID } from 'crypto';
import { Injectable } from '@nestjs/common';
import { ArtifactsRepository } from 'src/domain/artifacts/application/ports/artifacts-repository.port';
import {
  ArtifactDatasetsRepository,
  type ArtifactDatasetSummary,
} from 'src/domain/artifacts/application/ports/artifact-datasets-repository.port';
import type {
  ArtifactDatasetBinding,
  ArtifactDatasetChanges,
} from 'src/domain/artifacts/application/models/artifact-dataset-binding.model';
import {
  ArtifactDatasetNotFoundError,
  ArtifactDatasetsNotSupportedError,
  ArtifactLinkedSpreadsheetNotFoundError,
} from 'src/domain/artifacts/application/artifacts.errors';
import type { Artifact } from 'src/domain/artifacts/domain/artifact.entity';
import { ArtifactDataset } from 'src/domain/artifacts/domain/artifact-dataset.entity';
import {
  ArtifactDatasetsLimitExceededError,
  InvalidArtifactDatasetError,
} from 'src/domain/artifacts/domain/artifact-dataset.errors';
import {
  ARTIFACT_DATASET_LIMITS,
  DATASET_ARTIFACT_TYPES,
} from 'src/domain/artifacts/domain/artifacts.constants';
import { ArtifactType } from 'src/domain/artifacts/domain/value-objects/artifact-type.enum';

export interface DatasetRequest {
  readonly bindings?: readonly ArtifactDatasetBinding[];
  readonly removals?: readonly string[];
}

export interface PreparedDatasets {
  /** The names the new version reads. */
  readonly datasetNames: string[];
  readonly changes?: ArtifactDatasetChanges;
}

/**
 * Turns the dataset bindings of a write into the new version's dataset names
 * and the dataset writes, enforcing the per-artifact limits. Bindings replace
 * datasets of the same name; datasets not mentioned stay bound.
 */
@Injectable()
export class ArtifactDatasetBindingService {
  constructor(
    private readonly artifactsRepository: ArtifactsRepository,
    private readonly datasetsRepository: ArtifactDatasetsRepository,
  ) {}

  async prepareForNewArtifact(
    artifact: Artifact,
    userId: UUID,
    request: DatasetRequest,
  ): Promise<PreparedDatasets> {
    if (!this.acceptsDatasets(artifact, request) || !hasChanges(request)) {
      return { datasetNames: [] };
    }
    return this.prepare({ artifact, userId, request, current: [], stored: [] });
  }

  async prepareForNextVersion(
    artifact: Artifact,
    userId: UUID,
    request: DatasetRequest,
  ): Promise<PreparedDatasets> {
    if (!this.acceptsDatasets(artifact, request)) return { datasetNames: [] };
    const current =
      (await this.artifactsRepository.findVersionDatasetNames(
        artifact.id,
        artifact.currentVersionNumber,
      )) ?? [];
    if (!hasChanges(request)) return { datasetNames: current };
    const stored = await this.datasetsRepository.findSummaries(artifact.id);
    return this.prepare({ artifact, userId, request, current, stored });
  }

  /** False when there is nothing to do because the artifact holds no datasets. */
  private acceptsDatasets(
    artifact: Artifact,
    request: DatasetRequest,
  ): boolean {
    if (DATASET_ARTIFACT_TYPES.has(artifact.type)) return true;
    if (hasChanges(request)) {
      throw new ArtifactDatasetsNotSupportedError(artifact.type);
    }
    return false;
  }

  private async prepare(params: {
    artifact: Artifact;
    userId: UUID;
    request: DatasetRequest;
    current: readonly string[];
    stored: readonly ArtifactDatasetSummary[];
  }): Promise<PreparedDatasets> {
    const { artifact, request, stored } = params;
    const bindings = request.bindings ?? [];
    const removals = request.removals ?? [];
    assertDistinctNames(bindings, removals);
    assertRemovalsExist(artifact.id, removals, stored);

    const upserts = await this.buildDatasets(artifact, bindings, params.userId);
    assertWithinArtifactLimits(stored, upserts, removals);

    const removed = new Set(removals);
    const datasetNames = [
      ...new Set([...params.current, ...upserts.map((d) => d.name)]),
    ].filter((name) => !removed.has(name));
    return { datasetNames, changes: { upserts, removals: [...removals] } };
  }

  private async buildDatasets(
    artifact: Artifact,
    bindings: readonly ArtifactDatasetBinding[],
    userId: UUID,
  ): Promise<ArtifactDataset[]> {
    await this.assertLinkedSpreadsheetsAccessible(bindings, userId);
    return bindings.map((binding) =>
      binding.kind === 'copy'
        ? ArtifactDataset.copy({
            artifactId: artifact.id,
            name: binding.name,
            origin: binding.origin,
            columns: binding.columns,
            rows: binding.rows,
          })
        : ArtifactDataset.linkSpreadsheet({
            artifactId: artifact.id,
            name: binding.name,
            spreadsheetArtifactId: binding.spreadsheetArtifactId,
          }),
    );
  }

  /** A link is checked with the access of the user who creates it. */
  private async assertLinkedSpreadsheetsAccessible(
    bindings: readonly ArtifactDatasetBinding[],
    userId: UUID,
  ): Promise<void> {
    const linkedIds = bindings.flatMap((binding) =>
      binding.kind === 'spreadsheet-link'
        ? [binding.spreadsheetArtifactId]
        : [],
    );
    if (linkedIds.length === 0) return;
    const accessible =
      await this.artifactsRepository.findWithCurrentVersionByIds(
        linkedIds,
        userId,
      );
    const spreadsheetIds = new Set(
      accessible
        .filter((candidate) => candidate.type === ArtifactType.SPREADSHEET)
        .map((candidate) => candidate.id),
    );
    const missing = linkedIds.find((id) => !spreadsheetIds.has(id));
    if (missing) {
      throw new ArtifactLinkedSpreadsheetNotFoundError(missing);
    }
  }
}

function hasChanges(request: DatasetRequest): boolean {
  return (
    (request.bindings?.length ?? 0) > 0 || (request.removals?.length ?? 0) > 0
  );
}

function assertDistinctNames(
  bindings: readonly ArtifactDatasetBinding[],
  removals: readonly string[],
): void {
  const seen = new Set<string>();
  for (const name of [...bindings.map((b) => b.name), ...removals]) {
    if (seen.has(name)) {
      throw new InvalidArtifactDatasetError(
        name,
        'the name appears more than once; bind or remove each dataset once per call',
      );
    }
    seen.add(name);
  }
}

function assertRemovalsExist(
  artifactId: UUID,
  removals: readonly string[],
  stored: readonly ArtifactDatasetSummary[],
): void {
  const storedNames = stored.map((dataset) => dataset.name);
  const missing = removals.find((name) => !storedNames.includes(name));
  if (missing !== undefined) {
    throw new ArtifactDatasetNotFoundError(artifactId, missing, storedNames);
  }
}

function assertWithinArtifactLimits(
  stored: readonly ArtifactDatasetSummary[],
  upserts: readonly ArtifactDataset[],
  removals: readonly string[],
): void {
  const replaced = new Set([...removals, ...upserts.map((d) => d.name)]);
  const kept = stored.filter((dataset) => !replaced.has(dataset.name));
  const datasetCount = kept.length + upserts.length;
  const totalBytes = [...kept, ...upserts].reduce(
    (sum, dataset) => sum + dataset.sizeBytes,
    0,
  );
  if (
    datasetCount > ARTIFACT_DATASET_LIMITS.maxDatasets ||
    totalBytes > ARTIFACT_DATASET_LIMITS.maxTotalBytes
  ) {
    throw new ArtifactDatasetsLimitExceededError({ datasetCount, totalBytes });
  }
}
