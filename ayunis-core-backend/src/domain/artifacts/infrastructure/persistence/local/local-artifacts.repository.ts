import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import type { EntityManager, FindOperator, UpdateResult } from 'typeorm';
import { Injectable, Logger } from '@nestjs/common';
import { Transactional, TransactionHost } from '@nestjs-cls/transactional';
import { InjectRepository } from '@nestjs/typeorm';
import { Raw, Repository } from 'typeorm';
import { UUID } from 'crypto';

import {
  ArtifactsByWorkspaceListOptions,
  ArtifactsRepository,
} from 'src/domain/artifacts/application/ports/artifacts-repository.port';
import { ArtifactVersionConflictError } from 'src/domain/artifacts/application/artifacts.errors';
import { Artifact } from 'src/domain/artifacts/domain/artifact.entity';
import { ArtifactVersion } from 'src/domain/artifacts/domain/artifact-version.entity';
import { ArtifactType } from 'src/domain/artifacts/domain/value-objects/artifact-type.enum';
import { ArtifactDatasetChanges } from 'src/domain/artifacts/application/models/artifact-dataset-binding.model';
import { ArtifactImageChanges } from 'src/domain/artifacts/application/models/artifact-image-binding.model';
import { ArtifactRecord } from 'src/domain/artifacts/infrastructure/persistence/local/schema/artifact.record';
import { DocumentArtifactRecord } from 'src/domain/artifacts/infrastructure/persistence/local/schema/document-artifact.record';
import { ArtifactVersionRecord } from 'src/domain/artifacts/infrastructure/persistence/local/schema/artifact-version.record';
import { ArtifactMapper } from 'src/domain/artifacts/infrastructure/persistence/local/mappers/artifact.mapper';
import { ArtifactVersionMapper } from 'src/domain/artifacts/infrastructure/persistence/local/mappers/artifact-version.mapper';
import { LocalArtifactDatasetsRepository } from 'src/domain/artifacts/infrastructure/persistence/local/local-artifact-datasets.repository';
import { LocalArtifactImagesRepository } from 'src/domain/artifacts/infrastructure/persistence/local/local-artifact-images.repository';
import { isUniqueConstraintViolation } from 'src/common/util/unique-constraint.util';
import { Paginated } from 'src/common/pagination/paginated.entity';

@Injectable()
export class LocalArtifactsRepository extends ArtifactsRepository {
  private readonly logger = new Logger(LocalArtifactsRepository.name);

  constructor(
    @InjectRepository(ArtifactRecord)
    private readonly defaultArtifactRepo: Repository<ArtifactRecord>,
    @InjectRepository(DocumentArtifactRecord)
    private readonly defaultDocumentArtifactRepo: Repository<DocumentArtifactRecord>,
    @InjectRepository(ArtifactVersionRecord)
    private readonly defaultVersionRepo: Repository<ArtifactVersionRecord>,
    private readonly artifactMapper: ArtifactMapper,
    private readonly versionMapper: ArtifactVersionMapper,
    private readonly txHost: TransactionHost<TransactionalAdapterTypeOrm>,
    private readonly datasetsRepository: LocalArtifactDatasetsRepository,
    private readonly imagesRepository: LocalArtifactImagesRepository,
  ) {
    super();
  }

  private get artifactRepo(): Repository<ArtifactRecord> {
    const manager = this.txHost.tx as EntityManager | undefined;
    return manager?.getRepository(ArtifactRecord) ?? this.defaultArtifactRepo;
  }

  private get documentArtifactRepo(): Repository<DocumentArtifactRecord> {
    const manager = this.txHost.tx as EntityManager | undefined;
    return (
      manager?.getRepository(DocumentArtifactRecord) ??
      this.defaultDocumentArtifactRepo
    );
  }

  private get versionRepo(): Repository<ArtifactVersionRecord> {
    const manager = this.txHost.tx as EntityManager | undefined;
    return (
      manager?.getRepository(ArtifactVersionRecord) ?? this.defaultVersionRepo
    );
  }

  async create(artifact: Artifact): Promise<Artifact> {
    this.logger.log(
      {
        id: artifact.id,
        type: artifact.type,
      },
      'create',
    );
    const record = this.artifactMapper.toRecord(artifact);
    const saved = await this.artifactRepo.save(record);
    return this.artifactMapper.toDomain(saved);
  }

  private accessibleTo(userId: UUID) {
    return {
      userId,
      thread: { workspaceId: personalOrMemberWorkspace(userId) },
    };
  }

  async findById(id: UUID, userId: UUID): Promise<Artifact | null> {
    const record = await this.artifactRepo.findOne({
      where: { id, ...this.accessibleTo(userId) },
    });
    return record ? this.artifactMapper.toDomain(record) : null;
  }

  async findByThreadId(threadId: UUID, userId: UUID): Promise<Artifact[]> {
    const records = await this.artifactRepo.find({
      where: { threadId, ...this.accessibleTo(userId) },
      order: { createdAt: 'ASC' },
    });
    return records.map((r) => this.artifactMapper.toDomain(r));
  }

  async findByWorkspaceId(
    workspaceId: UUID,
    userId: UUID,
    options: ArtifactsByWorkspaceListOptions,
  ): Promise<Paginated<Artifact>> {
    const queryBuilder = this.artifactRepo
      .createQueryBuilder('artifact')
      .innerJoin('artifact.thread', 'thread')
      .where('artifact.userId = :userId', { userId })
      .andWhere('thread.workspaceId = :workspaceId', { workspaceId })
      .andWhere('artifact.type IN (:...artifactTypes)', {
        artifactTypes: Object.values(ArtifactType),
      });

    if (options.search) {
      queryBuilder.andWhere('artifact.title ILIKE :search', {
        search: `%${options.search}%`,
      });
    }
    if (options.type) {
      queryBuilder.andWhere('artifact.type = :artifactType', {
        artifactType: options.type,
      });
    }

    const [records, total] = await queryBuilder
      .orderBy('artifact.updatedAt', 'DESC')
      .addOrderBy('artifact.id', 'ASC')
      .skip(options.offset)
      .take(options.limit)
      .getManyAndCount();

    return new Paginated({
      data: records.map((record) => this.artifactMapper.toDomain(record)),
      limit: options.limit,
      offset: options.offset,
      total,
    });
  }

  async findByIdWithVersions(id: UUID, userId: UUID): Promise<Artifact | null> {
    const record = await this.artifactRepo.findOne({
      where: { id, ...this.accessibleTo(userId) },
      relations: { versions: true },
      order: { versions: { versionNumber: 'ASC' } },
    });
    return record ? this.artifactMapper.toDomain(record) : null;
  }

  async findWithCurrentVersionByIds(
    ids: readonly UUID[],
    userId: UUID,
  ): Promise<Artifact[]> {
    if (ids.length === 0) return [];
    const records = await this.artifactRepo
      .createQueryBuilder('artifact')
      .innerJoin('artifact.thread', 'thread')
      .leftJoinAndSelect(
        'artifact.versions',
        'version',
        'version.versionNumber = artifact.currentVersionNumber',
      )
      .where('artifact.id IN (:...ids)', { ids })
      .andWhere('artifact.userId = :userId', { userId })
      .andWhere(personalOrMemberWorkspaceSql('thread."workspaceId"'), {
        workspaceMemberId: userId,
      })
      .getMany();
    return records.map((record) => this.artifactMapper.toDomain(record));
  }

  async findVersionDatasetNames(
    artifactId: UUID,
    versionNumber: number,
  ): Promise<string[] | null> {
    const record = await this.versionRepo.findOne({
      select: { id: true, datasetNames: true },
      where: { artifactId, versionNumber },
    });
    return record ? (record.datasetNames ?? []) : null;
  }

  async addVersion(version: ArtifactVersion): Promise<ArtifactVersion> {
    this.logger.log(
      {
        artifactId: version.artifactId,
        versionNumber: version.versionNumber,
      },
      'addVersion',
    );
    const record = this.versionMapper.toRecord(version);
    const saved = await this.versionRepo.save(record);
    return this.versionMapper.toDomain(saved);
  }

  async updateCurrentVersionNumber(
    artifactId: UUID,
    versionNumber: number,
  ): Promise<void> {
    await this.artifactRepo.update(
      { id: artifactId },
      { currentVersionNumber: versionNumber },
    );
  }

  async updateLetterheadId(
    artifactId: UUID,
    letterheadId: UUID | null,
  ): Promise<void> {
    await this.documentArtifactRepo.update(
      { id: artifactId },
      { letterheadId, updatedAt: new Date() },
    );
  }

  @Transactional()
  async addVersionAndUpdateArtifact(params: {
    version: ArtifactVersion;
    expectedCurrentVersionNumber: number;
    letterheadId?: UUID | null;
    datasetChanges?: ArtifactDatasetChanges;
    imageChanges?: ArtifactImageChanges;
  }): Promise<ArtifactVersion> {
    const { version, expectedCurrentVersionNumber, letterheadId } = params;

    this.logVersionUpdate(params);

    try {
      const record = this.versionMapper.toRecord(version);
      const saved = await this.versionRepo.save(record);
      const createdVersion = this.versionMapper.toDomain(saved);

      const result = await this.moveCurrentVersion(
        version,
        expectedCurrentVersionNumber,
        letterheadId,
      );

      if (result.affected !== 1) {
        throw new ArtifactVersionConflictError(version.artifactId);
      }

      if (params.datasetChanges) {
        await this.datasetsRepository.applyChanges(
          version.artifactId,
          params.datasetChanges,
        );
      }
      if (params.imageChanges) {
        await this.imagesRepository.applyChanges(
          version.artifactId,
          params.imageChanges,
        );
      }

      return createdVersion;
    } catch (error) {
      if (isUniqueConstraintViolation(error)) {
        throw new ArtifactVersionConflictError(version.artifactId);
      }
      throw error;
    }
  }

  private moveCurrentVersion(
    version: ArtifactVersion,
    expectedCurrentVersionNumber: number,
    letterheadId: UUID | null | undefined,
  ): Promise<UpdateResult> {
    const where = {
      id: version.artifactId,
      currentVersionNumber: expectedCurrentVersionNumber,
    };
    const pointer = {
      currentVersionNumber: version.versionNumber,
      updatedAt: new Date(),
    };
    return letterheadId === undefined
      ? this.artifactRepo.update(where, pointer)
      : this.documentArtifactRepo.update(where, { ...pointer, letterheadId });
  }

  private logVersionUpdate(params: {
    version: ArtifactVersion;
    expectedCurrentVersionNumber: number;
    letterheadId?: UUID | null;
  }): void {
    this.logger.log(
      {
        artifactId: params.version.artifactId,
        versionNumber: params.version.versionNumber,
        expectedCurrentVersionNumber: params.expectedCurrentVersionNumber,
        shouldUpdateLetterhead: params.letterheadId !== undefined,
      },
      'addVersionAndUpdateArtifact',
    );
  }

  async delete(id: UUID): Promise<void> {
    await this.artifactRepo.delete({ id });
  }
}

/**
 * An artifact's chat is reachable while it is personal or its creator is still
 * a member of its workspace, as the threads module scopes chats. The column is
 * compared outside the subquery so it cannot bind to
 * `workspace_members."workspaceId"`.
 */
function personalOrMemberWorkspace(userId: UUID): FindOperator<UUID> {
  return Raw((column) => personalOrMemberWorkspaceSql(column), {
    workspaceMemberId: userId,
  }) as FindOperator<UUID>;
}

/** Binds the user as `:workspaceMemberId`. */
function personalOrMemberWorkspaceSql(column: string): string {
  return `(${column} IS NULL OR ${column} IN (
      SELECT member."workspaceId" FROM workspace_members member
      WHERE member."userId" = :workspaceMemberId
    ))`;
}
