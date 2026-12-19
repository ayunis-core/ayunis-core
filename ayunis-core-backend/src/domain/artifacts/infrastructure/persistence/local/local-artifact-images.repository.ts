import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import type { EntityManager } from 'typeorm';
import { Injectable, Logger } from '@nestjs/common';
import { TransactionHost } from '@nestjs-cls/transactional';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { UUID } from 'crypto';
import { ArtifactImagesRepository } from 'src/domain/artifacts/application/ports/artifact-images-repository.port';
import { ArtifactImageChanges } from 'src/domain/artifacts/application/models/artifact-image-binding.model';
import { ArtifactImage } from 'src/domain/artifacts/domain/artifact-image.entity';
import { ArtifactImageRecord } from 'src/domain/artifacts/infrastructure/persistence/local/schema/artifact-image.record';
import { ArtifactImageMapper } from 'src/domain/artifacts/infrastructure/persistence/local/mappers/artifact-image.mapper';

@Injectable()
export class LocalArtifactImagesRepository extends ArtifactImagesRepository {
  private readonly logger = new Logger(LocalArtifactImagesRepository.name);

  constructor(
    @InjectRepository(ArtifactImageRecord)
    private readonly defaultImageRepo: Repository<ArtifactImageRecord>,
    private readonly mapper: ArtifactImageMapper,
    private readonly txHost: TransactionHost<TransactionalAdapterTypeOrm>,
  ) {
    super();
  }

  private get imageRepo(): Repository<ArtifactImageRecord> {
    const manager = this.txHost.tx as EntityManager | undefined;
    return manager?.getRepository(ArtifactImageRecord) ?? this.defaultImageRepo;
  }

  async findByArtifactId(artifactId: UUID): Promise<ArtifactImage[]> {
    const records = await this.imageRepo.find({
      where: { artifactId },
      order: { name: 'ASC' },
    });
    return records.map((record) => this.mapper.toDomain(record));
  }

  async findByName(
    artifactId: UUID,
    name: string,
  ): Promise<ArtifactImage | null> {
    const record = await this.imageRepo.findOne({
      where: { artifactId, name },
    });
    return record ? this.mapper.toDomain(record) : null;
  }

  /**
   * A replaced image gets a new row, so its ID tells clients that the bytes
   * behind the name changed.
   */
  async applyChanges(
    artifactId: UUID,
    changes: ArtifactImageChanges,
  ): Promise<void> {
    this.logger.log(
      {
        artifactId,
        upserts: changes.upserts.length,
        removals: changes.removals.length,
      },
      'applyChanges',
    );
    const replaced = [
      ...changes.removals,
      ...changes.upserts.map((image) => image.name),
    ];
    if (replaced.length > 0) {
      await this.imageRepo.delete({ artifactId, name: In(replaced) });
    }
    if (changes.upserts.length > 0) {
      await this.imageRepo.insert(
        changes.upserts.map((image) => this.mapper.toInsertValues(image)),
      );
    }
  }
}
