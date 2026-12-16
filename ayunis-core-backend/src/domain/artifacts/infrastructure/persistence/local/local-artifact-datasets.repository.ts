import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import type { EntityManager } from 'typeorm';
import { Injectable, Logger } from '@nestjs/common';
import { TransactionHost } from '@nestjs-cls/transactional';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { UUID } from 'crypto';
import {
  ArtifactDatasetsRepository,
  ArtifactDatasetSummary,
} from 'src/domain/artifacts/application/ports/artifact-datasets-repository.port';
import { ArtifactDatasetChanges } from 'src/domain/artifacts/application/models/artifact-dataset-binding.model';
import { ArtifactDataset } from 'src/domain/artifacts/domain/artifact-dataset.entity';
import { ArtifactDatasetRecord } from 'src/domain/artifacts/infrastructure/persistence/local/schema/artifact-dataset.record';
import { ArtifactDatasetMapper } from 'src/domain/artifacts/infrastructure/persistence/local/mappers/artifact-dataset.mapper';

@Injectable()
export class LocalArtifactDatasetsRepository extends ArtifactDatasetsRepository {
  private readonly logger = new Logger(LocalArtifactDatasetsRepository.name);

  constructor(
    @InjectRepository(ArtifactDatasetRecord)
    private readonly defaultDatasetRepo: Repository<ArtifactDatasetRecord>,
    private readonly mapper: ArtifactDatasetMapper,
    private readonly txHost: TransactionHost<TransactionalAdapterTypeOrm>,
  ) {
    super();
  }

  private get datasetRepo(): Repository<ArtifactDatasetRecord> {
    const manager = this.txHost.tx as EntityManager | undefined;
    return (
      manager?.getRepository(ArtifactDatasetRecord) ?? this.defaultDatasetRepo
    );
  }

  async findSummaries(artifactId: UUID): Promise<ArtifactDatasetSummary[]> {
    return this.datasetRepo.find({
      select: { name: true, origin: true, sizeBytes: true },
      where: { artifactId },
      order: { name: 'ASC' },
    });
  }

  async findByNames(
    artifactId: UUID,
    names: readonly string[],
  ): Promise<ArtifactDataset[]> {
    if (names.length === 0) return [];
    const records = await this.datasetRepo.find({
      where: { artifactId, name: In([...names]) },
    });
    return records.map((record) => this.mapper.toDomain(record));
  }

  async applyChanges(
    artifactId: UUID,
    changes: ArtifactDatasetChanges,
  ): Promise<void> {
    this.logger.log(
      {
        artifactId,
        upserts: changes.upserts.length,
        removals: changes.removals.length,
      },
      'applyChanges',
    );
    if (changes.removals.length > 0) {
      await this.datasetRepo.delete({
        artifactId,
        name: In([...changes.removals]),
      });
    }
    if (changes.upserts.length > 0) {
      await this.datasetRepo
        .createQueryBuilder()
        .insert()
        .into(ArtifactDatasetRecord)
        .values(
          changes.upserts.map((dataset) => this.mapper.toInsertValues(dataset)),
        )
        .orUpdate(
          [
            'origin',
            'columns',
            'rows',
            'spreadsheetArtifactId',
            'rowCount',
            'sizeBytes',
            'updatedAt',
          ],
          ['artifactId', 'name'],
        )
        .execute();
    }
  }
}
