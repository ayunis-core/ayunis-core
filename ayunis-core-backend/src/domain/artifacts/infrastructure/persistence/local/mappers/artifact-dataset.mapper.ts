import { Injectable } from '@nestjs/common';
import type { QueryDeepPartialEntity } from 'typeorm';
import { ArtifactDataset } from 'src/domain/artifacts/domain/artifact-dataset.entity';
import { ArtifactDatasetRecord } from 'src/domain/artifacts/infrastructure/persistence/local/schema/artifact-dataset.record';

@Injectable()
export class ArtifactDatasetMapper {
  toDomain(record: ArtifactDatasetRecord): ArtifactDataset {
    return new ArtifactDataset({
      id: record.id,
      artifactId: record.artifactId,
      name: record.name,
      origin: record.origin,
      columns: record.columns,
      rows: record.rows,
      spreadsheetArtifactId: record.spreadsheetArtifactId,
      rowCount: record.rowCount,
      sizeBytes: record.sizeBytes,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
  }

  toInsertValues(
    domain: ArtifactDataset,
  ): QueryDeepPartialEntity<ArtifactDatasetRecord> {
    return {
      id: domain.id,
      artifactId: domain.artifactId,
      name: domain.name,
      origin: domain.origin,
      columns: domain.columns,
      rows: domain.rows,
      spreadsheetArtifactId: domain.spreadsheetArtifactId,
      rowCount: domain.rowCount,
      sizeBytes: domain.sizeBytes,
    };
  }
}
