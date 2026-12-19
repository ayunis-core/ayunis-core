import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import type { EntityManager } from 'typeorm';
import { TransactionHost } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { UUID } from 'crypto';
import {
  WorkspacesRepository,
  type WorkspaceContextRefs,
  type WorkspaceListStats,
} from 'src/domain/workspaces/application/ports/workspaces-repository.port';
import { In, Repository, SelectQueryBuilder } from 'typeorm';
import { WorkspaceNotFoundError } from 'src/domain/workspaces/application/workspaces.errors';
import { Workspace } from 'src/domain/workspaces/domain/workspace.entity';
import { WorkspaceMapper } from './mappers/workspace.mapper';
import { WorkspaceRecord } from './schema/workspace.record';
import { WorkspaceMemberRecord } from './schema/workspace-member.record';
import { SkillRecord } from 'src/domain/skills/infrastructure/persistence/local/schema/skill.record';
import { KnowledgeBaseRecord } from 'src/domain/knowledge-bases/infrastructure/persistence/local/schema/knowledge-base.record';
import { KnowledgeBaseActivationRecord } from 'src/domain/knowledge-bases/infrastructure/persistence/local/schema/knowledge-base-activation.record';
import { Paginated } from 'src/common/pagination/paginated.entity';
import type { WorkspaceListOptions } from 'src/domain/workspaces/application/ports/workspaces-repository.port';
import type { WorkspaceSortKey } from 'src/domain/workspaces/application/models/workspace-sort-key.model';

@Injectable()
export class LocalWorkspacesRepository extends WorkspacesRepository {
  constructor(
    @InjectRepository(WorkspaceRecord)
    private readonly defaultRepo: Repository<WorkspaceRecord>,
    @InjectRepository(SkillRecord)
    private readonly defaultSkillsRepo: Repository<SkillRecord>,
    @InjectRepository(KnowledgeBaseRecord)
    private readonly defaultKnowledgeBasesRepo: Repository<KnowledgeBaseRecord>,
    @InjectRepository(KnowledgeBaseActivationRecord)
    private readonly defaultKnowledgeBaseActivationsRepo: Repository<KnowledgeBaseActivationRecord>,
    private readonly mapper: WorkspaceMapper,
    private readonly txHost: TransactionHost<TransactionalAdapterTypeOrm>,
  ) {
    super();
  }

  private get repo(): Repository<WorkspaceRecord> {
    const manager = this.txHost.tx as EntityManager | undefined;
    return manager?.getRepository(WorkspaceRecord) ?? this.defaultRepo;
  }

  private get skillsRepo(): Repository<SkillRecord> {
    const manager = this.txHost.tx as EntityManager | undefined;
    return manager?.getRepository(SkillRecord) ?? this.defaultSkillsRepo;
  }

  private get knowledgeBasesRepo(): Repository<KnowledgeBaseRecord> {
    const manager = this.txHost.tx as EntityManager | undefined;
    return (
      manager?.getRepository(KnowledgeBaseRecord) ??
      this.defaultKnowledgeBasesRepo
    );
  }

  private get knowledgeBaseActivationsRepo(): Repository<KnowledgeBaseActivationRecord> {
    const manager = this.txHost.tx as EntityManager | undefined;
    return (
      manager?.getRepository(KnowledgeBaseActivationRecord) ??
      this.defaultKnowledgeBaseActivationsRepo
    );
  }

  async findAllByUserId(
    userId: UUID,
    query: WorkspaceListOptions,
  ): Promise<Paginated<Workspace>> {
    const countQuery = this.createWorkspaceCountQuery(userId, query);
    const listQuery = this.createWorkspaceListQuery(userId, query);

    const [records, total] = await Promise.all([
      listQuery
        .addOrderBy('workspace.id', 'ASC')
        .skip(query.offset)
        .take(query.limit)
        .getMany(),
      countQuery.getCount(),
    ]);

    return new Paginated({
      data: records.map((record) => this.mapper.toDomain(record)),
      limit: query.limit,
      offset: query.offset,
      total,
    });
  }

  private createWorkspaceCountQuery(
    userId: UUID,
    query: Pick<WorkspaceListOptions, 'search'>,
  ): SelectQueryBuilder<WorkspaceRecord> {
    const countQuery = this.createMemberWorkspacesQuery(userId);
    this.applyWorkspaceSearch(countQuery, query.search);
    return countQuery;
  }

  private createWorkspaceListQuery(
    userId: UUID,
    query: Pick<WorkspaceListOptions, 'search' | 'sort'>,
  ): SelectQueryBuilder<WorkspaceRecord> {
    const listQuery = this.createMemberWorkspacesQuery(userId)
      .leftJoin(
        'threads',
        'thread',
        'thread."workspaceId" = workspace.id AND thread."userId" = :userId',
        { userId },
      )
      .addGroupBy('workspace.id');

    this.applyWorkspaceSearch(listQuery, query.search);
    this.applyWorkspaceSort(listQuery, query.sort);
    return listQuery;
  }

  private createMemberWorkspacesQuery(
    userId: UUID,
  ): SelectQueryBuilder<WorkspaceRecord> {
    return this.repo
      .createQueryBuilder('workspace')
      .innerJoin(
        WorkspaceMemberRecord,
        'member',
        'member.workspaceId = workspace.id AND member.userId = :userId',
        { userId },
      );
  }

  private applyWorkspaceSearch(
    query: SelectQueryBuilder<WorkspaceRecord>,
    search?: string,
  ): void {
    if (search) {
      query.andWhere('workspace.name ILIKE :search', {
        search: `%${search}%`,
      });
    }
  }

  private applyWorkspaceSort(
    query: SelectQueryBuilder<WorkspaceRecord>,
    sort: WorkspaceSortKey,
  ): void {
    // skip/take with joins orders a distinct-ids subquery, which reads any
    // dotted order key as alias.property, so expressions are ordered by alias.
    if (sort === 'name') {
      query
        .addSelect('LOWER(workspace.name)', 'name_sort_key')
        .orderBy('name_sort_key', 'ASC');
      return;
    }
    if (sort === 'createdAt') {
      query.orderBy('workspace.createdAt', 'DESC');
      return;
    }
    query
      .addSelect(
        `GREATEST(
           workspace."updatedAt",
           COALESCE(
             MAX(COALESCE(thread."lastActivityAt", thread."createdAt")),
             workspace."updatedAt"
           )
         )`,
        'effective_activity_at',
      )
      .orderBy('effective_activity_at', 'DESC');
  }

  async findAllByIds(userId: UUID, ids: UUID[]): Promise<Workspace[]> {
    if (ids.length === 0) return [];
    const records = await this.createMemberWorkspacesQuery(userId)
      .where('workspace.id IN (:...ids)', { ids })
      .getMany();
    return records.map((record) => this.mapper.toDomain(record));
  }

  async findMemberless(ids: UUID[]): Promise<Workspace[]> {
    if (ids.length === 0) return [];
    const records = await this.repo
      .createQueryBuilder('workspace')
      .where('workspace.id IN (:...ids)', { ids })
      .andWhere(
        'NOT EXISTS (SELECT 1 FROM workspace_members member WHERE member."workspaceId" = workspace.id)',
      )
      .getMany();
    return records.map((record) => this.mapper.toDomain(record));
  }

  // Read-only seam onto the threads table by name. Importing the threads
  // module here would reverse the threads → workspaces dependency and close a
  // cycle, so this aggregate query stays raw SQL instead.
  async getListStats(
    userId: UUID,
    workspaceIds: UUID[],
  ): Promise<Map<UUID, WorkspaceListStats>> {
    if (workspaceIds.length === 0) {
      return new Map();
    }
    const rows: Array<WorkspaceListStats & { workspaceId: UUID }> =
      await this.repo.manager.query(
        `SELECT w."id" AS "workspaceId",
                (SELECT COUNT(*)::int FROM threads t
                  WHERE t."workspaceId" = w."id" AND t."userId" = $2) AS "chatCount",
                (SELECT MAX(COALESCE(t."lastActivityAt", t."createdAt")) FROM threads t
                  WHERE t."workspaceId" = w."id" AND t."userId" = $2) AS "lastActivityAt",
                (SELECT COUNT(*)::int FROM skills s
                  WHERE s."workspaceId" = w."id") AS "skillCount",
                (SELECT COUNT(*)::int FROM knowledge_bases k
                  WHERE k."workspaceId" = w."id") AS "knowledgeBaseCount"
         FROM workspaces w
         WHERE w."id" = ANY($1)`,
        [workspaceIds, userId],
      );
    return new Map(
      rows.map(({ workspaceId, ...stats }) => [workspaceId, stats]),
    );
  }

  async findById(userId: UUID, id: UUID): Promise<Workspace | null> {
    const record = await this.createMemberWorkspacesQuery(userId)
      .where('workspace.id = :id', { id })
      .getOne();
    return record ? this.mapper.toDomain(record) : null;
  }

  async save(workspace: Workspace): Promise<Workspace> {
    const saved = await this.repo.save(this.mapper.toRecord(workspace));
    return this.mapper.toDomain(saved);
  }

  async getContextRefs(workspaceId: UUID): Promise<WorkspaceContextRefs> {
    const [skills, knowledgeBases] = await Promise.all([
      this.skillsRepo.find({ where: { workspaceId }, select: { id: true } }),
      this.knowledgeBasesRepo.find({ where: { workspaceId } }),
    ]);
    const activeKnowledgeBaseIds = new Set(
      (knowledgeBases.length > 0
        ? await this.knowledgeBaseActivationsRepo.find({
            where: {
              workspaceId,
              knowledgeBaseId: In(
                knowledgeBases.map((knowledgeBase) => knowledgeBase.id),
              ),
            },
            select: { knowledgeBaseId: true },
          })
        : []
      ).map((activation) => activation.knowledgeBaseId),
    );

    return {
      skillIds: skills.map((skill) => skill.id),
      knowledgeBases: knowledgeBases.map((knowledgeBase) => ({
        id: knowledgeBase.id,
        name: knowledgeBase.name,
        description: knowledgeBase.description,
        documentCount: 0,
        isActive: activeKnowledgeBaseIds.has(knowledgeBase.id),
      })),
    };
  }

  async delete(id: UUID): Promise<void> {
    const result = await this.repo.delete({ id });
    if (result.affected === 0) throw new WorkspaceNotFoundError(id);
  }
}
