import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { TransactionHost } from '@nestjs-cls/transactional';
import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import type { UUID } from 'crypto';
import { Brackets, Repository, type EntityManager } from 'typeorm';
import { whereCollectiveOwner } from 'src/domain/ownership/infrastructure/persistence/collective-owner.db-query';
import { RecordingTemplateRepository } from 'src/domain/recording-templates/application/ports/recording-template.repository.port';
import type { RecordingTemplate } from 'src/domain/recording-templates/domain/recording-template';
import { WorkspaceRecordingTemplate } from 'src/domain/recording-templates/domain/workspace-recording-template.entity';
import type { ReadableCollectiveOwners } from 'src/iam/teams/application/models/collective-owner.model';
import { RecordingTemplateMapper } from './mappers/recording-template.mapper';
import { RecordingTemplateRecord } from './schema/recording-template.record';

@Injectable()
export class LocalRecordingTemplateRepository extends RecordingTemplateRepository {
  constructor(
    @InjectRepository(RecordingTemplateRecord)
    private readonly defaultRepository: Repository<RecordingTemplateRecord>,
    private readonly mapper: RecordingTemplateMapper,
    private readonly txHost: TransactionHost<TransactionalAdapterTypeOrm>,
  ) {
    super();
  }

  private get repository(): Repository<RecordingTemplateRecord> {
    const transactionManager = this.txHost.tx as EntityManager | undefined;
    return (
      transactionManager?.getRepository(RecordingTemplateRecord) ??
      this.defaultRepository
    );
  }

  async findById(
    id: UUID,
    options?: { lock?: boolean },
  ): Promise<RecordingTemplate | null> {
    const record = await this.repository.findOne({
      where: { id },
      ...(options?.lock
        ? { lock: { mode: 'pessimistic_write' as const } }
        : {}),
    });
    return record ? this.mapper.toDomain(record) : null;
  }

  async findAllReadable(
    userId: UUID,
    collectiveOwners: ReadableCollectiveOwners,
  ): Promise<RecordingTemplate[]> {
    const records = await this.repository
      .createQueryBuilder('template')
      .where(
        new Brackets((owner) =>
          owner
            .where(
              new Brackets((personal) =>
                personal
                  .where('template.userId = :userId', { userId })
                  .andWhere('template.orgId = :orgId', {
                    orgId: collectiveOwners.orgId,
                  }),
              ),
            )
            .orWhere(
              new Brackets((collective) =>
                whereCollectiveOwner(collective, 'template', collectiveOwners),
              ),
            ),
        ),
      )
      .orderBy('LOWER(template.name)', 'ASC')
      .addOrderBy('template.id', 'ASC')
      .getMany();
    return records.map((record) => this.mapper.toDomain(record));
  }

  async findAllByWorkspaceId(
    workspaceId: UUID,
  ): Promise<WorkspaceRecordingTemplate[]> {
    const records = await this.repository
      .createQueryBuilder('template')
      .where('template.workspaceId = :workspaceId', { workspaceId })
      .orderBy('LOWER(template.name)', 'ASC')
      .addOrderBy('template.id', 'ASC')
      .getMany();
    return records.map((record) => {
      const template = this.mapper.toDomain(record);
      if (!(template instanceof WorkspaceRecordingTemplate)) {
        throw new Error(`Expected workspace recording template ${record.id}`);
      }
      return template;
    });
  }

  async save(template: RecordingTemplate): Promise<RecordingTemplate> {
    const saved = await this.repository.save(this.mapper.toRecord(template));
    return this.mapper.toDomain(saved);
  }

  async delete(template: RecordingTemplate): Promise<void> {
    await this.repository.delete({ id: template.id });
  }
}
