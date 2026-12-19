import type { UUID } from 'crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ArtifactsRepository } from 'src/domain/artifacts/application/ports/artifacts-repository.port';
import { ArtifactDatasetsRepository } from 'src/domain/artifacts/application/ports/artifact-datasets-repository.port';
import { ArtifactImagesRepository } from 'src/domain/artifacts/application/ports/artifact-images-repository.port';
import {
  ArtifactNotFoundError,
  ArtifactTypeMismatchError,
  ArtifactVersionNotFoundError,
  UnexpectedArtifactError,
} from 'src/domain/artifacts/application/artifacts.errors';
import {
  type ArtifactData,
  type ArtifactDatasetData,
  ArtifactDatasetStatus,
  type ArtifactImageData,
} from 'src/domain/artifacts/application/models/artifact-data.model';
import { evaluateSpreadsheetValues } from 'src/domain/artifacts/application/util/spreadsheet-values.util';
import type { Artifact } from 'src/domain/artifacts/domain/artifact.entity';
import type { ArtifactDataset } from 'src/domain/artifacts/domain/artifact-dataset.entity';
import { ArtifactType } from 'src/domain/artifacts/domain/value-objects/artifact-type.enum';
import {
  DATASET_ARTIFACT_TYPES,
  IMAGE_ARTIFACT_TYPES,
} from 'src/domain/artifacts/domain/artifacts.constants';
import { ContextService } from 'src/common/context/services/context.service';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { FindArtifactDataQuery } from './find-artifact-data.query';

/**
 * The datasets a version of a JSX artifact or a deck reads, and the images
 * a deck holds. Access to the
 * artifact is checked first; each linked spreadsheet is then read with the
 * viewer's own access, so a spreadsheet the viewer cannot open, or one that
 * was deleted, is reported as unavailable without failing the other datasets.
 */
@Injectable()
export class FindArtifactDataUseCase {
  private readonly logger = new Logger(FindArtifactDataUseCase.name);

  constructor(
    private readonly artifactsRepository: ArtifactsRepository,
    private readonly datasetsRepository: ArtifactDatasetsRepository,
    private readonly imagesRepository: ArtifactImagesRepository,
    private readonly contextService: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedArtifactError)
  async execute(query: FindArtifactDataQuery): Promise<ArtifactData> {
    this.logger.log(
      { artifactId: query.artifactId, versionNumber: query.versionNumber },
      'Finding artifact data',
    );
    const { userId } = getRequiredUserContext(this.contextService);

    const artifact = await this.artifactsRepository.findById(
      query.artifactId,
      userId,
    );
    if (!artifact) {
      throw new ArtifactNotFoundError(query.artifactId);
    }
    if (!DATASET_ARTIFACT_TYPES.has(artifact.type)) {
      throw new ArtifactTypeMismatchError(
        artifact.id,
        `${ArtifactType.JSX} or ${ArtifactType.DECK}`,
        artifact.type,
      );
    }

    const versionNumber = query.versionNumber ?? artifact.currentVersionNumber;
    const names = await this.artifactsRepository.findVersionDatasetNames(
      artifact.id,
      versionNumber,
    );
    if (names === null) {
      throw new ArtifactVersionNotFoundError(artifact.id, versionNumber);
    }

    const datasets = await this.datasetsRepository.findByNames(
      artifact.id,
      names,
    );
    const spreadsheets = await this.findLinkedSpreadsheets(datasets, userId);
    const datasetsByName = new Map(datasets.map((d) => [d.name, d]));

    return {
      artifactId: artifact.id,
      versionNumber,
      datasets: names.map((name) =>
        this.toData(name, datasetsByName.get(name), spreadsheets),
      ),
      images: await this.findImages(artifact),
    };
  }

  private async findImages(artifact: Artifact): Promise<ArtifactImageData[]> {
    if (!IMAGE_ARTIFACT_TYPES.has(artifact.type)) return [];
    const images = await this.imagesRepository.findByArtifactId(artifact.id);
    return images.map(({ id, name, contentType, sizeBytes }) => ({
      id,
      name,
      contentType,
      sizeBytes,
    }));
  }

  private async findLinkedSpreadsheets(
    datasets: readonly ArtifactDataset[],
    userId: UUID,
  ): Promise<Map<UUID, Artifact>> {
    const linkedIds = datasets.flatMap((dataset) =>
      dataset.spreadsheetArtifactId ? [dataset.spreadsheetArtifactId] : [],
    );
    const accessible =
      await this.artifactsRepository.findWithCurrentVersionByIds(
        linkedIds,
        userId,
      );
    return new Map(
      accessible
        .filter((candidate) => candidate.type === ArtifactType.SPREADSHEET)
        .map((candidate) => [candidate.id, candidate]),
    );
  }

  private toData(
    name: string,
    dataset: ArtifactDataset | undefined,
    spreadsheets: ReadonlyMap<UUID, Artifact>,
  ): ArtifactDatasetData {
    if (!dataset) {
      return { name, origin: null, status: ArtifactDatasetStatus.UNAVAILABLE };
    }
    if (dataset.columns && dataset.rows) {
      return {
        name,
        origin: dataset.origin,
        status: ArtifactDatasetStatus.AVAILABLE,
        columns: dataset.columns,
        rows: dataset.rows,
      };
    }
    const spreadsheet = dataset.spreadsheetArtifactId
      ? spreadsheets.get(dataset.spreadsheetArtifactId)
      : undefined;
    const content = spreadsheet?.versions[0]?.content;
    const values =
      content === undefined ? null : this.evaluate(dataset, content);
    if (!values) {
      return {
        name,
        origin: dataset.origin,
        status: ArtifactDatasetStatus.UNAVAILABLE,
      };
    }
    return {
      name,
      origin: dataset.origin,
      status: ArtifactDatasetStatus.AVAILABLE,
      ...values,
    };
  }

  private evaluate(
    dataset: ArtifactDataset,
    content: string,
  ): ReturnType<typeof evaluateSpreadsheetValues> | null {
    try {
      return evaluateSpreadsheetValues(content);
    } catch (error) {
      this.logger.warn(
        {
          artifactId: dataset.artifactId,
          spreadsheetArtifactId: dataset.spreadsheetArtifactId,
          error: error instanceof Error ? error.message : 'Unknown error',
        },
        'Linked spreadsheet could not be evaluated',
      );
      return null;
    }
  }
}
