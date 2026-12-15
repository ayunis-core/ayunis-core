import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { TransactionHost } from '@nestjs-cls/transactional';
import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import {
  Brackets,
  Repository,
  type EntityManager,
  type FindOptionsWhere,
} from 'typeorm';
import {
  RecordingTemplateDefaultRepository,
  type RecordingTemplateReader,
} from 'src/domain/recording-templates/application/ports/recording-template-default.repository.port';
import type {
  RecordingTemplateDefault,
  RecordingTemplateDefaultOwner,
  ResolvedRecordingTemplateDefault,
} from 'src/domain/recording-templates/domain/recording-template-default.entity';
import { RecordingTemplateDefaultMapper } from './mappers/recording-template-default.mapper';
import {
  ORG_DEFAULT_PREDICATE,
  RecordingTemplateDefaultRecord,
} from './schema/recording-template-default.record';

@Injectable()
export class LocalRecordingTemplateDefaultRepository extends RecordingTemplateDefaultRepository {
  constructor(
    @InjectRepository(RecordingTemplateDefaultRecord)
    private readonly defaultRepository: Repository<RecordingTemplateDefaultRecord>,
    private readonly mapper: RecordingTemplateDefaultMapper,
    private readonly txHost: TransactionHost<TransactionalAdapterTypeOrm>,
  ) {
    super();
  }

  private get repository(): Repository<RecordingTemplateDefaultRecord> {
    const transactionManager = this.txHost.tx as EntityManager | undefined;
    return (
      transactionManager?.getRepository(RecordingTemplateDefaultRecord) ??
      this.defaultRepository
    );
  }

  async findForOwners(
    owners: RecordingTemplateDefaultOwner[],
    reader: RecordingTemplateReader,
  ): Promise<ResolvedRecordingTemplateDefault[]> {
    if (owners.length === 0) return [];
    const records = await this.repository
      .createQueryBuilder('templateDefault')
      .leftJoinAndSelect(
        'templateDefault.template',
        'template',
        readableTemplateCondition(reader),
        {
          readerUserId: reader.userId,
          readerOrgId: reader.orgId,
          readerTeamIds: reader.teamIds,
          readerWorkspaceIds: reader.workspaceIds,
        },
      )
      .where('templateDefault.orgId = :orgId', { orgId: reader.orgId })
      .andWhere(
        new Brackets((query) => {
          owners.forEach((owner, index) =>
            query.orWhere(...ownerCondition(owner, index)),
          );
        }),
      )
      .getMany();
    return records
      .map((record) => this.mapper.toResolved(record))
      .filter((resolved) => resolved !== null);
  }

  async save(templateDefault: RecordingTemplateDefault): Promise<void> {
    const { column, predicate } = conflictTarget(templateDefault.owner);
    await this.repository
      .createQueryBuilder()
      .insert()
      .values({
        ...this.mapper.toRecordValues(templateDefault),
        updatedAt: new Date(),
      })
      .orUpdate(['templateId', 'updatedAt'], [column], {
        indexPredicate: predicate,
      })
      .execute();
  }

  async delete(owner: RecordingTemplateDefaultOwner): Promise<void> {
    await this.repository.delete(ownerWhere(owner));
  }
}

function ownerWhere(
  owner: RecordingTemplateDefaultOwner,
): FindOptionsWhere<RecordingTemplateDefaultRecord> {
  switch (owner.type) {
    case 'personal':
      return { userId: owner.userId };
    case 'workspace':
      return { workspaceId: owner.workspaceId };
    case 'team':
      return { teamId: owner.teamId };
    case 'org':
      return { orgId: owner.orgId, isOrgOwned: true };
  }
}

function readableTemplateCondition(reader: RecordingTemplateReader): string {
  return [
    '(template.userId = :readerUserId AND template.orgId = :readerOrgId)',
    '(template.isOrgOwned = true AND template.orgId = :readerOrgId)',
    ...(reader.teamIds.length > 0
      ? ['template.teamId IN (:...readerTeamIds)']
      : []),
    ...(reader.workspaceIds.length > 0
      ? ['template.workspaceId IN (:...readerWorkspaceIds)']
      : []),
  ].join(' OR ');
}

function ownerCondition(
  owner: RecordingTemplateDefaultOwner,
  index: number,
): [string, Record<string, string>] {
  const parameter = `owner${index}`;
  switch (owner.type) {
    case 'personal':
      return [
        `templateDefault.userId = :${parameter}`,
        { [parameter]: owner.userId },
      ];
    case 'workspace':
      return [
        `templateDefault.workspaceId = :${parameter}`,
        { [parameter]: owner.workspaceId },
      ];
    case 'team':
      return [
        `templateDefault.teamId = :${parameter}`,
        { [parameter]: owner.teamId },
      ];
    case 'org':
      return [
        `(templateDefault.isOrgOwned = true AND templateDefault.orgId = :${parameter})`,
        { [parameter]: owner.orgId },
      ];
  }
}

/** The partial unique index an owner's row is upserted on. */
function conflictTarget(owner: RecordingTemplateDefaultOwner): {
  column: string;
  predicate: string;
} {
  switch (owner.type) {
    case 'personal':
      return { column: 'userId', predicate: '"userId" IS NOT NULL' };
    case 'workspace':
      return { column: 'workspaceId', predicate: '"workspaceId" IS NOT NULL' };
    case 'team':
      return { column: 'teamId', predicate: '"teamId" IS NOT NULL' };
    case 'org':
      return { column: 'orgId', predicate: ORG_DEFAULT_PREDICATE };
  }
}
