import { Injectable } from '@nestjs/common';
import type { QueryDeepPartialEntity } from 'typeorm';
import { ArtifactImage } from 'src/domain/artifacts/domain/artifact-image.entity';
import { ArtifactImageRecord } from 'src/domain/artifacts/infrastructure/persistence/local/schema/artifact-image.record';

@Injectable()
export class ArtifactImageMapper {
  toDomain(record: ArtifactImageRecord): ArtifactImage {
    return new ArtifactImage({
      id: record.id,
      artifactId: record.artifactId,
      name: record.name,
      contentType: record.contentType,
      sizeBytes: record.sizeBytes,
      storageKey: record.storageKey,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
  }

  toInsertValues(
    domain: ArtifactImage,
  ): QueryDeepPartialEntity<ArtifactImageRecord> {
    return {
      id: domain.id,
      artifactId: domain.artifactId,
      name: domain.name,
      contentType: domain.contentType,
      sizeBytes: domain.sizeBytes,
      storageKey: domain.storageKey,
    };
  }
}
