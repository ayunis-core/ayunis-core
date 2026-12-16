import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { TransactionHost } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { UUID } from 'crypto';
import type { EntityManager, EntityTarget } from 'typeorm';
import { In, IsNull, LessThan, Repository } from 'typeorm';
import { Paginated } from 'src/common/pagination/paginated.entity';
import type { PaginatedQueryParams } from 'src/common/pagination/paginated.query';
import type { UnreadNotificationTypeCount } from 'src/domain/notifications/application/models/unread-notification-counts.model';
import type {
  NotificationsFilter,
  NotificationsOrder,
} from 'src/domain/notifications/application/ports/notifications.repository.port';
import { NotificationsRepository } from 'src/domain/notifications/application/ports/notifications.repository.port';
import type {
  Notification,
  RoutineNotification,
} from 'src/domain/notifications/domain/notification.entity';
import type { NotificationType } from 'src/domain/notifications/domain/notification-type.enum';
import { SkillRecord } from 'src/domain/skills/infrastructure/persistence/local/schema/skill.record';
import { KnowledgeBaseRecord } from 'src/domain/knowledge-bases/infrastructure/persistence/local/schema/knowledge-base.record';
import { NotificationMapper } from './mappers/notification.mapper';
import {
  KnowledgeBaseNotificationRecord,
  NotificationRecord,
  RoutineNotificationRecord,
  SkillNotificationRecord,
  WorkspaceNotificationRecord,
} from './schema/notification.record';

@Injectable()
export class LocalNotificationsRepository extends NotificationsRepository {
  constructor(
    @InjectRepository(NotificationRecord)
    private readonly defaultRepo: Repository<NotificationRecord>,
    private readonly mapper: NotificationMapper,
    private readonly txHost: TransactionHost<TransactionalAdapterTypeOrm>,
  ) {
    super();
  }

  private get repo(): Repository<NotificationRecord> {
    const manager = this.txHost.tx as EntityManager | undefined;
    return manager?.getRepository(NotificationRecord) ?? this.defaultRepo;
  }

  async createMany(notifications: Notification[]): Promise<void> {
    await this.insertBySubject(this.repo.manager, notifications);
  }

  createWithinRoutineThreadLimit(
    notifications: RoutineNotification[],
    routineThreadId: UUID,
    limit: number,
  ): Promise<boolean> {
    return this.repo.manager.transaction(async (manager) => {
      // Held until the transaction ends, so a concurrent call for the same
      // thread counts these notifications before deciding.
      await manager.query(
        'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
        [`notification-limit:${routineThreadId}`],
      );
      const sent = await manager
        .getRepository(RoutineNotificationRecord)
        .count({ where: { routineThreadId } });
      if (sent + notifications.length > limit) return false;
      await this.insertBySubject(manager, notifications);
      return true;
    });
  }

  // An insert writes the discriminator of its target, so each record class
  // gets its own statement.
  private async insertBySubject(
    manager: EntityManager,
    notifications: Notification[],
  ): Promise<void> {
    const byRecordClass = new Map<
      EntityTarget<NotificationRecord>,
      NotificationRecord[]
    >();
    for (const notification of notifications) {
      const record = this.mapper.toRecord(notification);
      const recordClass =
        record.constructor as EntityTarget<NotificationRecord>;
      byRecordClass.set(recordClass, [
        ...(byRecordClass.get(recordClass) ?? []),
        record,
      ]);
    }
    for (const [recordClass, records] of byRecordClass) {
      await manager
        .createQueryBuilder()
        .insert()
        .into(recordClass)
        .values(records)
        .execute();
    }
  }

  async findById(userId: UUID, id: UUID): Promise<Notification | null> {
    const record = await this.repo.findOne({ where: { id, userId } });
    return record ? this.mapper.toDomain(record) : null;
  }

  async findPageByUserId(
    userId: UUID,
    { limit, offset }: PaginatedQueryParams,
    { routineId, type, unread }: NotificationsFilter = {},
    { unreadFirst }: NotificationsOrder = {},
  ): Promise<Paginated<Notification>> {
    const query = this.repo
      .createQueryBuilder('notification')
      .where('notification.userId = :userId', { userId });
    if (routineId) {
      query.andWhere('notification.routineId = :routineId', { routineId });
    }
    if (type) query.andWhere('notification.type = :type', { type });
    if (unread) query.andWhere('notification.readAt IS NULL');
    if (unreadFirst) query.addOrderBy('notification.readAt IS NULL', 'DESC');
    const [records, total] = await query
      .addOrderBy('notification.createdAt', 'DESC')
      .addOrderBy('notification.id', 'DESC')
      .take(limit)
      .skip(offset)
      .getManyAndCount();
    return new Paginated({
      data: records.map((record) => this.mapper.toDomain(record)),
      limit,
      offset,
      total,
    });
  }

  async countUnreadByType(
    userId: UUID,
  ): Promise<UnreadNotificationTypeCount[]> {
    const rows = await this.repo
      .createQueryBuilder('notification')
      .select('notification.type', 'type')
      .addSelect('COUNT(*)::int', 'count')
      .where('notification.userId = :userId', { userId })
      .andWhere('notification.readAt IS NULL')
      .groupBy('notification.type')
      .orderBy('notification.type', 'ASC')
      .getRawMany<{ type: NotificationType; count: number }>();
    return rows.map(({ type, count }) => ({ type, count }));
  }

  async markRead(
    userId: UUID,
    id: UUID,
    readAt: Date,
  ): Promise<Notification | null> {
    const result = await this.repo
      .createQueryBuilder()
      .update(NotificationRecord)
      .set({ readAt: () => 'COALESCE("readAt", :readAt)' })
      .where('id = :id AND "userId" = :userId', { id, userId })
      .setParameters({ readAt })
      .returning('*')
      .execute();
    const record = (result.raw as NotificationRecord[]).at(0);
    return record ? this.mapper.toDomain(record) : null;
  }

  async markUnread(userId: UUID, id: UUID): Promise<Notification | null> {
    const result = await this.repo
      .createQueryBuilder()
      .update(NotificationRecord)
      .set({ readAt: null })
      .where('id = :id AND "userId" = :userId', { id, userId })
      .returning('*')
      .execute();
    const record = (result.raw as NotificationRecord[]).at(0);
    return record ? this.mapper.toDomain(record) : null;
  }

  async markAllRead(userId: UUID, readAt: Date): Promise<number> {
    const result = await this.repo.update(
      { userId, readAt: IsNull() },
      { readAt },
    );
    return result.affected ?? 0;
  }

  countByOrgCreatedBefore(orgId: UUID, before: Date): Promise<number> {
    return this.repo.count({
      where: { orgId, createdAt: LessThan(before) },
    });
  }

  async deleteByOrgCreatedBefore(orgId: UUID, before: Date): Promise<number> {
    const result = await this.repo.delete({
      orgId,
      createdAt: LessThan(before),
    });
    return result.affected ?? 0;
  }

  async deleteByUserIdAndWorkspaceId(
    userId: UUID,
    workspaceId: UUID,
  ): Promise<number> {
    const result = await this.repo.manager
      .getRepository(WorkspaceNotificationRecord)
      .delete({ userId, workspaceId });
    return result.affected ?? 0;
  }

  // The only reads of other modules' tables: the skills and knowledge-bases
  // modules import the teams module, so the team cannot ask them what it owns.
  async deleteByUserIdAboutTeam(userId: UUID, teamId: UUID): Promise<number> {
    const query = this.repo.createQueryBuilder();
    const teamSkillIds = query
      .subQuery()
      .select('skill.id')
      .from(SkillRecord, 'skill')
      .where('skill.teamId = :teamId')
      .getQuery();
    const teamKnowledgeBaseIds = query
      .subQuery()
      .select('knowledgeBase.id')
      .from(KnowledgeBaseRecord, 'knowledgeBase')
      .where('knowledgeBase.teamId = :teamId')
      .getQuery();
    const result = await query
      .delete()
      .from(NotificationRecord)
      .where('"userId" = :userId', { userId })
      .andWhere(
        `("teamId" = :teamId OR "skillId" IN ${teamSkillIds} OR "knowledgeBaseId" IN ${teamKnowledgeBaseIds})`,
        { teamId },
      )
      .execute();
    return result.affected ?? 0;
  }

  async deleteBySkillIdAndUserIds(
    skillId: UUID,
    userIds: UUID[],
  ): Promise<number> {
    if (userIds.length === 0) return 0;
    const result = await this.repo.manager
      .getRepository(SkillNotificationRecord)
      .delete({ skillId, userId: In(userIds) });
    return result.affected ?? 0;
  }

  async deleteByKnowledgeBaseIdAndUserIds(
    knowledgeBaseId: UUID,
    userIds: UUID[],
  ): Promise<number> {
    if (userIds.length === 0) return 0;
    const result = await this.repo.manager
      .getRepository(KnowledgeBaseNotificationRecord)
      .delete({ knowledgeBaseId, userId: In(userIds) });
    return result.affected ?? 0;
  }
}
