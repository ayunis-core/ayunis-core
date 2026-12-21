import { randomUUID } from 'crypto';
import type { UUID } from 'crypto';
import { DataSource, EntitySchema } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import type { TransactionHost } from '@nestjs-cls/transactional';
import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import {
  aKnowledgeBaseNotification,
  aNotification,
  anIntegrationNotification,
  aSkillNotification,
  aTeamNotification,
  aWorkspaceNotification,
} from 'src/domain/notifications/testing/notification.fixtures';
import {
  IntegrationNotification,
  KnowledgeBaseNotification,
  type Notification,
  RoutineNotification,
  SkillNotification,
  TeamNotification,
  WorkspaceNotification,
} from 'src/domain/notifications/domain/notification.entity';
import { SkillRecord } from 'src/domain/skills/infrastructure/persistence/local/schema/skill.record';
import { KnowledgeBaseRecord } from 'src/domain/knowledge-bases/infrastructure/persistence/local/schema/knowledge-base.record';
import { NotificationMediaType } from 'src/domain/notifications/domain/notification-media';
import { NotificationSubject } from 'src/domain/notifications/domain/notification-subject.enum';
import { NotificationType } from 'src/domain/notifications/domain/notification-type.enum';
import { LocalNotificationsRepository } from './local-notifications.repository';
import { NotificationMapper } from './mappers/notification.mapper';
import {
  IntegrationNotificationRecord,
  KnowledgeBaseNotificationRecord,
  NotificationRecord,
  RoutineNotificationRecord,
  SkillNotificationRecord,
  TeamNotificationRecord,
  WorkspaceNotificationRecord,
} from './schema/notification.record';

// The tables without their foreign keys, so the test needs no users, orgs,
// routines, threads, workspaces, skills, teams, integrations or knowledge
// bases.
const notificationSchema = new EntitySchema<NotificationRecord>({
  name: 'NotificationRecord',
  target: NotificationRecord,
  tableName: 'notifications',
  inheritance: { column: { name: 'subject', type: 'varchar' } },
  columns: {
    id: { type: 'uuid', primary: true },
    createdAt: { type: 'timestamp', createDate: true },
    updatedAt: { type: 'timestamp', updateDate: true },
    userId: { type: 'uuid' },
    orgId: { type: 'uuid' },
    subject: { type: String },
    type: { type: String },
    headline: { type: String },
    subheadline: { type: String, nullable: true },
    body: { type: 'text' },
    mediaType: { type: String, nullable: true },
    mediaUrl: { type: String, nullable: true },
    mediaStorageKey: { type: String, nullable: true },
    mediaContentType: { type: String, nullable: true },
    readAt: { type: 'timestamptz', nullable: true },
  },
});

const routineNotificationSchema = new EntitySchema<RoutineNotificationRecord>({
  name: 'RoutineNotificationRecord',
  target: RoutineNotificationRecord,
  type: 'entity-child',
  discriminatorValue: NotificationSubject.ROUTINE,
  columns: {
    routineId: { type: 'uuid', nullable: true },
    routineThreadId: { type: 'uuid', nullable: true },
  },
});

const workspaceNotificationSchema =
  new EntitySchema<WorkspaceNotificationRecord>({
    name: 'WorkspaceNotificationRecord',
    target: WorkspaceNotificationRecord,
    type: 'entity-child',
    discriminatorValue: NotificationSubject.WORKSPACE,
    columns: {
      workspaceId: { type: 'uuid', nullable: true },
    },
  });

const skillNotificationSchema = new EntitySchema<SkillNotificationRecord>({
  name: 'SkillNotificationRecord',
  target: SkillNotificationRecord,
  type: 'entity-child',
  discriminatorValue: NotificationSubject.SKILL,
  columns: { skillId: { type: 'uuid', nullable: true } },
});

const teamNotificationSchema = new EntitySchema<TeamNotificationRecord>({
  name: 'TeamNotificationRecord',
  target: TeamNotificationRecord,
  type: 'entity-child',
  discriminatorValue: NotificationSubject.TEAM,
  columns: { teamId: { type: 'uuid', nullable: true } },
});

const integrationNotificationSchema =
  new EntitySchema<IntegrationNotificationRecord>({
    name: 'IntegrationNotificationRecord',
    target: IntegrationNotificationRecord,
    type: 'entity-child',
    discriminatorValue: NotificationSubject.INTEGRATION,
    columns: { mcpIntegrationId: { type: 'uuid', nullable: true } },
  });

const knowledgeBaseNotificationSchema =
  new EntitySchema<KnowledgeBaseNotificationRecord>({
    name: 'KnowledgeBaseNotificationRecord',
    target: KnowledgeBaseNotificationRecord,
    type: 'entity-child',
    discriminatorValue: NotificationSubject.KNOWLEDGE_BASE,
    columns: { knowledgeBaseId: { type: 'uuid', nullable: true } },
  });

// Only what the team cleanup reads: which team owns a skill or a knowledge
// base.
const skillSchema = new EntitySchema<Pick<SkillRecord, 'id' | 'teamId'>>({
  name: 'SkillRecord',
  target: SkillRecord,
  tableName: 'skills',
  columns: {
    id: { type: 'uuid', primary: true },
    teamId: { type: 'uuid', nullable: true },
  },
});

const knowledgeBaseSchema = new EntitySchema<
  Pick<KnowledgeBaseRecord, 'id' | 'teamId'>
>({
  name: 'KnowledgeBaseRecord',
  target: KnowledgeBaseRecord,
  tableName: 'knowledge_bases',
  columns: {
    id: { type: 'uuid', primary: true },
    teamId: { type: 'uuid', nullable: true },
  },
});

const byId = (a: string, b: string) => a.localeCompare(b);

describe('LocalNotificationsRepository (PostgreSQL)', () => {
  let db: DataSource;
  let repository: LocalNotificationsRepository;
  let schema: string;
  const owner = randomUUID();
  const otherUser = randomUUID();
  const org = randomUUID();

  beforeAll(async () => {
    schema = `notifications_${randomUUID().replaceAll('-', '')}`;
    db = new DataSource({
      ...(typeormConfigRaw as PostgresConnectionOptions),
      schema,
      entities: [
        notificationSchema,
        routineNotificationSchema,
        workspaceNotificationSchema,
        skillNotificationSchema,
        teamNotificationSchema,
        integrationNotificationSchema,
        knowledgeBaseNotificationSchema,
        skillSchema,
        knowledgeBaseSchema,
      ],
      migrations: [],
      migrationsRun: false,
      logging: false,
    });
    await db.initialize();
    await db.query(`CREATE SCHEMA "${schema}"`);
    await db.synchronize();
    repository = new LocalNotificationsRepository(
      db.getRepository(NotificationRecord),
      new NotificationMapper(),
      {
        tx: undefined,
      } as unknown as TransactionHost<TransactionalAdapterTypeOrm>,
    );
  }, 30_000);

  beforeEach(async () => {
    await db.getRepository(NotificationRecord).clear();
    await db.getRepository(SkillRecord).clear();
    await db.getRepository(KnowledgeBaseRecord).clear();
  });

  afterAll(async () => {
    if (!db?.isInitialized) return;
    await db.query(`DROP SCHEMA "${schema}" CASCADE`);
    await db.destroy();
  }, 30_000);

  async function stored<T extends Notification>(notification: T): Promise<T> {
    await repository.createMany([notification]);
    return notification;
  }

  function storedRoutineNotification(
    overrides: Parameters<typeof aNotification>[0] = {},
  ) {
    return stored(
      aNotification({
        id: randomUUID(),
        userId: owner,
        orgId: org,
        ...overrides,
      }),
    );
  }

  describe('createMany', () => {
    it('stores every recipient as a workspace notification with the same content and link', async () => {
      const workspaceId = randomUUID();

      await repository.createMany(
        [owner, otherUser].map((userId) =>
          aWorkspaceNotification({
            id: randomUUID(),
            userId,
            orgId: org,
            workspaceId,
          }),
        ),
      );

      for (const userId of [owner, otherUser]) {
        const page = await repository.findPageByUserId(userId, {
          limit: 10,
          offset: 0,
        });
        expect(page.data).toHaveLength(1);
        expect(page.data[0]).toBeInstanceOf(WorkspaceNotification);
        expect(page.data[0]).toMatchObject({
          userId,
          subject: NotificationSubject.WORKSPACE,
          type: NotificationType.ORGANIZATION,
          headline: 'Sie wurden zu einem Arbeitsbereich hinzugefügt',
          workspaceId,
          readAt: null,
        });
      }
    });
  });

  describe('subjects', () => {
    it('lists routine and workspace notifications together, each with its own links', async () => {
      const workspaceId = randomUUID();
      await storedRoutineNotification({
        createdAt: new Date('2026-11-07T06:00:00.000Z'),
      });
      await stored(
        aWorkspaceNotification({
          id: randomUUID(),
          userId: owner,
          orgId: org,
          workspaceId,
          createdAt: new Date('2026-11-07T07:00:00.000Z'),
        }),
      );

      const { data } = await repository.findPageByUserId(owner, {
        limit: 10,
        offset: 0,
      });

      expect(data).toHaveLength(2);
      expect(data[0]).toBeInstanceOf(WorkspaceNotification);
      expect(data[0]).toMatchObject({ workspaceId });
      expect(data[1]).toBeInstanceOf(RoutineNotification);
      expect(data[1]).toMatchObject({
        routineId: aNotification().routineId,
        routineThreadId: aNotification().routineThreadId,
      });
    });

    it('reads back skill, team, integration and knowledge base notifications with their link, also after reading them', async () => {
      const skill = await stored(
        aSkillNotification({ id: randomUUID(), userId: owner, orgId: org }),
      );
      const team = await stored(
        aTeamNotification({ id: randomUUID(), userId: owner, orgId: org }),
      );
      const integration = await stored(
        anIntegrationNotification({
          id: randomUUID(),
          userId: owner,
          orgId: org,
        }),
      );

      const knowledgeBase = await stored(
        aKnowledgeBaseNotification({
          id: randomUUID(),
          userId: owner,
          orgId: org,
        }),
      );

      const { data } = await repository.findPageByUserId(owner, {
        limit: 10,
        offset: 0,
      });
      const read = await Promise.all(
        [skill, team, integration, knowledgeBase].map(({ id }) =>
          repository.markRead(owner, id, new Date()),
        ),
      );

      for (const notifications of [data, read]) {
        expect(notifications).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              constructor: SkillNotification,
              type: NotificationType.ORGANIZATION,
              skillId: skill.skillId,
            }),
            expect.objectContaining({
              constructor: TeamNotification,
              type: NotificationType.ORGANIZATION,
              teamId: team.teamId,
            }),
            expect.objectContaining({
              constructor: IntegrationNotification,
              type: NotificationType.ORGANIZATION,
              mcpIntegrationId: integration.mcpIntegrationId,
            }),
            expect.objectContaining({
              constructor: KnowledgeBaseNotification,
              type: NotificationType.ORGANIZATION,
              knowledgeBaseId: knowledgeBase.knowledgeBaseId,
            }),
          ]),
        );
      }
    });

    it('keeps the workspace link when a workspace notification is read or unread again', async () => {
      const workspaceId = randomUUID();
      const notification = await stored(
        aWorkspaceNotification({
          id: randomUUID(),
          userId: owner,
          orgId: org,
          workspaceId,
        }),
      );

      const read = await repository.markRead(
        owner,
        notification.id,
        new Date(),
      );
      const unread = await repository.markUnread(owner, notification.id);

      for (const changed of [read, unread]) {
        expect(changed).toBeInstanceOf(WorkspaceNotification);
        expect(changed).toMatchObject({ workspaceId });
      }
    });
  });

  describe('createWithinRoutineThreadLimit', () => {
    function aRunNotification(routineThreadId: UUID) {
      return aNotification({
        id: randomUUID(),
        userId: owner,
        orgId: org,
        routineThreadId,
      });
    }

    it('creates at most the limit of notifications for one thread, even when sent at once', async () => {
      const routineThreadId = randomUUID();

      const results = await Promise.all(
        Array.from({ length: 5 }, () =>
          repository.createWithinRoutineThreadLimit(
            [aRunNotification(routineThreadId)],
            routineThreadId,
            3,
          ),
        ),
      );

      expect(results.filter(Boolean)).toHaveLength(3);
      expect(
        await db
          .getRepository(RoutineNotificationRecord)
          .count({ where: { routineThreadId } }),
      ).toBe(3);
    });

    it('counts each routine thread on its own', async () => {
      const first = randomUUID();
      const second = randomUUID();
      for (let i = 0; i < 3; i++) {
        await storedRoutineNotification({ routineThreadId: first });
      }

      await expect(
        repository.createWithinRoutineThreadLimit(
          [aRunNotification(second)],
          second,
          3,
        ),
      ).resolves.toBe(true);
    });
  });

  it('reads back a notification without subheadline and with its image', async () => {
    const notification = await storedRoutineNotification({
      subheadline: null,
      media: {
        type: NotificationMediaType.IMAGE,
        storageKey: 'notifications/routinen-sind-da.png',
        contentType: 'image/png',
      },
      routineId: null,
      routineThreadId: null,
    });

    await expect(
      repository.findById(owner, notification.id),
    ).resolves.toMatchObject({
      subheadline: null,
      media: {
        type: NotificationMediaType.IMAGE,
        storageKey: 'notifications/routinen-sind-da.png',
        contentType: 'image/png',
      },
    });
  });

  describe('owner scope', () => {
    it("does not find another user's notification", async () => {
      const notification = await storedRoutineNotification();

      await expect(
        repository.findById(otherUser, notification.id),
      ).resolves.toBeNull();
      await expect(
        repository.findById(owner, notification.id),
      ).resolves.toMatchObject({ id: notification.id });
    });

    it("does not mark another user's notification read", async () => {
      const notification = await storedRoutineNotification();

      await expect(
        repository.markRead(otherUser, notification.id, new Date()),
      ).resolves.toBeNull();
      expect(
        (await repository.findById(owner, notification.id))?.readAt,
      ).toBeNull();
    });

    it("does not mark another user's notification unread", async () => {
      const readAt = new Date('2026-11-07T08:00:00.000Z');
      const notification = await storedRoutineNotification({ readAt });

      await expect(
        repository.markUnread(otherUser, notification.id),
      ).resolves.toBeNull();
      expect(
        (await repository.findById(owner, notification.id))?.readAt,
      ).toEqual(readAt);
    });
  });

  describe('findPageByUserId', () => {
    it("lists only the user's notifications, newest first, with the total", async () => {
      const older = await storedRoutineNotification({
        createdAt: new Date('2026-11-05T06:00:00.000Z'),
      });
      const newer = await storedRoutineNotification({
        createdAt: new Date('2026-11-07T06:00:00.000Z'),
      });
      await storedRoutineNotification({ userId: otherUser });

      const page = await repository.findPageByUserId(owner, {
        limit: 1,
        offset: 0,
      });

      expect(page.total).toBe(2);
      expect(page.data.map((n) => n.id)).toEqual([newer.id]);
      const next = await repository.findPageByUserId(owner, {
        limit: 1,
        offset: 1,
      });
      expect(next.data.map((n) => n.id)).toEqual([older.id]);
    });

    it("lists only the user's notifications of one routine when filtered by it", async () => {
      const routineId = randomUUID();
      const error = await storedRoutineNotification({
        routineId,
        type: NotificationType.ROUTINE_ERROR,
        createdAt: new Date('2026-11-07T06:00:00.000Z'),
      });
      const finding = await storedRoutineNotification({
        routineId,
        createdAt: new Date('2026-11-06T06:00:00.000Z'),
      });
      await storedRoutineNotification({ routineId: randomUUID() });
      await storedRoutineNotification({ routineId: null });
      await storedRoutineNotification({ userId: otherUser, routineId });

      const page = await repository.findPageByUserId(
        owner,
        { limit: 20, offset: 0 },
        { routineId },
      );

      expect(page.total).toBe(2);
      expect(page.data.map((n) => n.id)).toEqual([error.id, finding.id]);
      const second = await repository.findPageByUserId(
        owner,
        { limit: 1, offset: 1 },
        { routineId },
      );
      expect(second).toMatchObject({ total: 2 });
      expect(second.data.map((n) => n.id)).toEqual([finding.id]);
    });

    it("lists only the user's notifications of one type when filtered by it", async () => {
      const error = await storedRoutineNotification({
        type: NotificationType.ROUTINE_ERROR,
        createdAt: new Date('2026-11-07T06:00:00.000Z'),
      });
      const olderError = await storedRoutineNotification({
        type: NotificationType.ROUTINE_ERROR,
        createdAt: new Date('2026-11-06T06:00:00.000Z'),
      });
      await storedRoutineNotification({ type: NotificationType.ROUTINE });
      await storedRoutineNotification({
        userId: otherUser,
        type: NotificationType.ROUTINE_ERROR,
      });

      const page = await repository.findPageByUserId(
        owner,
        { limit: 20, offset: 0 },
        { type: NotificationType.ROUTINE_ERROR },
      );

      expect(page.total).toBe(2);
      expect(page.data.map((n) => n.id)).toEqual([error.id, olderError.id]);
    });

    it("lists only the user's unread notifications of one type when filtered by both", async () => {
      const unread = await storedRoutineNotification({
        type: NotificationType.ROUTINE_ERROR,
        createdAt: new Date('2026-11-07T06:00:00.000Z'),
      });
      const olderUnread = await storedRoutineNotification({
        type: NotificationType.ROUTINE_ERROR,
        createdAt: new Date('2026-11-06T06:00:00.000Z'),
      });
      await storedRoutineNotification({
        type: NotificationType.ROUTINE_ERROR,
        readAt: new Date('2026-11-07T08:00:00.000Z'),
      });
      await storedRoutineNotification({ type: NotificationType.ROUTINE });
      await storedRoutineNotification({
        userId: otherUser,
        type: NotificationType.ROUTINE_ERROR,
      });

      const page = await repository.findPageByUserId(
        owner,
        { limit: 20, offset: 0 },
        { type: NotificationType.ROUTINE_ERROR, unread: true },
      );

      expect(page.total).toBe(2);
      expect(page.data.map((n) => n.id)).toEqual([unread.id, olderUnread.id]);
    });

    it('lists unread notifications before read ones, each newest first, when asked to', async () => {
      const readAt = new Date('2026-11-08T08:00:00.000Z');
      const newestRead = await storedRoutineNotification({
        readAt,
        createdAt: new Date('2026-11-07T06:00:00.000Z'),
      });
      const olderUnread = await storedRoutineNotification({
        createdAt: new Date('2026-11-05T06:00:00.000Z'),
      });
      const olderRead = await storedRoutineNotification({
        readAt,
        createdAt: new Date('2026-11-04T06:00:00.000Z'),
      });
      const newerUnread = await storedRoutineNotification({
        createdAt: new Date('2026-11-06T06:00:00.000Z'),
      });

      const page = await repository.findPageByUserId(
        owner,
        { limit: 3, offset: 0 },
        {},
        { unreadFirst: true },
      );

      expect(page.total).toBe(4);
      expect(page.data.map((n) => n.id)).toEqual([
        newerUnread.id,
        olderUnread.id,
        newestRead.id,
      ]);
      const next = await repository.findPageByUserId(
        owner,
        { limit: 3, offset: 3 },
        {},
        { unreadFirst: true },
      );
      expect(next.data.map((n) => n.id)).toEqual([olderRead.id]);
    });

    it("finds nothing for another user's routine", async () => {
      const routineId = randomUUID();
      await storedRoutineNotification({ userId: otherUser, routineId });

      const page = await repository.findPageByUserId(
        owner,
        { limit: 20, offset: 0 },
        { routineId },
      );

      expect(page).toMatchObject({ total: 0, data: [] });
    });
  });

  describe('read state', () => {
    it('keeps the first read time when read again', async () => {
      const notification = await storedRoutineNotification();
      const firstRead = new Date('2026-11-07T08:00:00.000Z');

      await repository.markRead(owner, notification.id, firstRead);
      const again = await repository.markRead(
        owner,
        notification.id,
        new Date('2026-11-07T09:00:00.000Z'),
      );

      expect(again?.readAt).toEqual(firstRead);
    });

    it('marks a read notification unread', async () => {
      const notification = await storedRoutineNotification({
        readAt: new Date('2026-11-07T08:00:00.000Z'),
      });

      const unread = await repository.markUnread(owner, notification.id);

      expect(unread?.readAt).toBeNull();
      await expect(repository.countUnreadByType(owner)).resolves.toEqual([
        { type: NotificationType.ROUTINE, count: 1 },
      ]);
    });

    it("counts and marks all of only the user's unread notifications", async () => {
      await storedRoutineNotification();
      await storedRoutineNotification();
      await storedRoutineNotification({
        readAt: new Date('2026-11-06T08:00:00.000Z'),
      });
      await storedRoutineNotification({ userId: otherUser });

      await expect(repository.countUnreadByType(owner)).resolves.toEqual([
        { type: NotificationType.ROUTINE, count: 2 },
      ]);
      await expect(repository.markAllRead(owner, new Date())).resolves.toBe(2);
      await expect(repository.countUnreadByType(owner)).resolves.toEqual([]);
      await expect(repository.countUnreadByType(otherUser)).resolves.toEqual([
        { type: NotificationType.ROUTINE, count: 1 },
      ]);
    });

    it("counts only the user's unread notifications per type", async () => {
      await storedRoutineNotification({ type: NotificationType.ROUTINE_ERROR });
      await storedRoutineNotification();
      await storedRoutineNotification({ type: NotificationType.ROUTINE_ERROR });
      await storedRoutineNotification({
        type: NotificationType.ROUTINE_ERROR,
        readAt: new Date('2026-11-06T08:00:00.000Z'),
      });
      await storedRoutineNotification({
        userId: otherUser,
        type: NotificationType.ROUTINE_ERROR,
      });

      await expect(repository.countUnreadByType(owner)).resolves.toEqual([
        { type: NotificationType.ROUTINE, count: 1 },
        { type: NotificationType.ROUTINE_ERROR, count: 2 },
      ]);
    });
  });

  describe('deleteByUserIdAndWorkspaceId', () => {
    it("deletes only the user's notifications about that workspace", async () => {
      const workspaceId = randomUUID();
      const aboutWorkspace = (
        overrides: Parameters<typeof aWorkspaceNotification>[0] = {},
      ) =>
        stored(
          aWorkspaceNotification({
            id: randomUUID(),
            userId: owner,
            orgId: org,
            workspaceId,
            ...overrides,
          }),
        );
      const removed = await aboutWorkspace();
      const otherMember = await aboutWorkspace({ userId: otherUser });
      const otherWorkspace = await aboutWorkspace({
        workspaceId: randomUUID(),
      });
      const routineFinding = await storedRoutineNotification();

      await expect(
        repository.deleteByUserIdAndWorkspaceId(owner, workspaceId),
      ).resolves.toBe(1);

      const remaining = await db.getRepository(NotificationRecord).find();
      expect(remaining.map((n) => n.id)).toEqual(
        expect.arrayContaining([
          otherMember.id,
          otherWorkspace.id,
          routineFinding.id,
        ]),
      );
      expect(remaining).toHaveLength(3);
      expect(remaining.map((n) => n.id)).not.toContain(removed.id);
    });
  });

  describe('deleteByUserIdAboutTeam', () => {
    it("deletes only the user's notifications about the team and the skills and knowledge bases it owns now", async () => {
      const teamId = randomUUID();
      const otherTeamId = randomUUID();
      const teamSkillId = randomUUID();
      const otherTeamSkillId = randomUUID();
      const orgSkillId = randomUUID();
      await db.getRepository(SkillRecord).insert([
        { id: teamSkillId, teamId },
        { id: otherTeamSkillId, teamId: otherTeamId },
        { id: orgSkillId, teamId: null },
      ]);
      const teamKnowledgeBaseId = randomUUID();
      const otherTeamKnowledgeBaseId = randomUUID();
      const orgKnowledgeBaseId = randomUUID();
      await db.getRepository(KnowledgeBaseRecord).insert([
        { id: teamKnowledgeBaseId, teamId },
        { id: otherTeamKnowledgeBaseId, teamId: otherTeamId },
        { id: orgKnowledgeBaseId, teamId: null },
      ]);
      const about = (
        notification: Notification & { id: UUID },
      ): Promise<Notification> => stored(notification);
      const ids = (overrides: { userId?: UUID } = {}) => ({
        id: randomUUID(),
        userId: owner,
        orgId: org,
        ...overrides,
      });
      const removed = [
        await about(aTeamNotification({ ...ids(), teamId })),
        await about(aSkillNotification({ ...ids(), skillId: teamSkillId })),
        await about(
          aKnowledgeBaseNotification({
            ...ids(),
            knowledgeBaseId: teamKnowledgeBaseId,
          }),
        ),
      ];
      const kept = [
        await about(aTeamNotification({ ...ids(), teamId: otherTeamId })),
        await about(
          aSkillNotification({ ...ids(), skillId: otherTeamSkillId }),
        ),
        await about(aSkillNotification({ ...ids(), skillId: orgSkillId })),
        await about(
          aKnowledgeBaseNotification({
            ...ids(),
            knowledgeBaseId: otherTeamKnowledgeBaseId,
          }),
        ),
        await about(
          aKnowledgeBaseNotification({
            ...ids(),
            knowledgeBaseId: orgKnowledgeBaseId,
          }),
        ),
        await about(
          aKnowledgeBaseNotification({
            ...ids({ userId: otherUser }),
            knowledgeBaseId: teamKnowledgeBaseId,
          }),
        ),
        await about(
          aTeamNotification({ ...ids({ userId: otherUser }), teamId }),
        ),
        await about(
          aSkillNotification({
            ...ids({ userId: otherUser }),
            skillId: teamSkillId,
          }),
        ),
        await storedRoutineNotification(),
      ];

      await expect(
        repository.deleteByUserIdAboutTeam(owner, teamId),
      ).resolves.toBe(removed.length);

      const remaining = await db.getRepository(NotificationRecord).find();
      expect(remaining.map(({ id }) => id).sort(byId)).toEqual(
        kept.map(({ id }) => id).sort(byId),
      );
    });
  });

  describe('deleteBySkillIdAndUserIds', () => {
    it("deletes the given users' notifications about the skill and no others", async () => {
      const skillId = randomUUID();
      const third = randomUUID();
      const about = (userId: UUID, overrides = {}) =>
        stored(
          aSkillNotification({
            id: randomUUID(),
            userId,
            orgId: org,
            skillId,
            ...overrides,
          }),
        );
      await about(owner);
      await about(otherUser);
      const stillAllowed = await about(third);
      const otherSkill = await about(owner, { skillId: randomUUID() });

      await expect(
        repository.deleteBySkillIdAndUserIds(skillId, [owner, otherUser]),
      ).resolves.toBe(2);
      await expect(
        repository.deleteBySkillIdAndUserIds(skillId, []),
      ).resolves.toBe(0);

      const remaining = await db.getRepository(NotificationRecord).find();
      expect(remaining.map(({ id }) => id).sort(byId)).toEqual(
        [stillAllowed.id, otherSkill.id].sort(byId),
      );
    });
  });

  describe('deleteByKnowledgeBaseIdAndUserIds', () => {
    it("deletes the given users' notifications about the knowledge base and no others", async () => {
      const knowledgeBaseId = randomUUID();
      const third = randomUUID();
      const about = (userId: UUID, overrides = {}) =>
        stored(
          aKnowledgeBaseNotification({
            id: randomUUID(),
            userId,
            orgId: org,
            knowledgeBaseId,
            ...overrides,
          }),
        );
      await about(owner);
      await about(otherUser);
      const stillAllowed = await about(third);
      const otherKnowledgeBase = await about(owner, {
        knowledgeBaseId: randomUUID(),
      });

      await expect(
        repository.deleteByKnowledgeBaseIdAndUserIds(knowledgeBaseId, [
          owner,
          otherUser,
        ]),
      ).resolves.toBe(2);
      await expect(
        repository.deleteByKnowledgeBaseIdAndUserIds(knowledgeBaseId, []),
      ).resolves.toBe(0);

      const remaining = await db.getRepository(NotificationRecord).find();
      expect(remaining.map(({ id }) => id).sort(byId)).toEqual(
        [stillAllowed.id, otherKnowledgeBase.id].sort(byId),
      );
    });
  });

  describe('retention', () => {
    it("deletes only the org's notifications created before the cutoff", async () => {
      const cutoff = new Date('2026-08-09T04:00:00.000Z');
      const expired = await storedRoutineNotification({
        createdAt: new Date('2026-08-01T06:00:00.000Z'),
      });
      const kept = await storedRoutineNotification({
        createdAt: new Date('2026-08-10T06:00:00.000Z'),
      });
      const otherOrg = await storedRoutineNotification({
        orgId: randomUUID(),
        createdAt: new Date('2026-08-01T06:00:00.000Z'),
      });

      await expect(
        repository.countByOrgCreatedBefore(org, cutoff),
      ).resolves.toBe(1);
      await expect(
        repository.deleteByOrgCreatedBefore(org, cutoff),
      ).resolves.toBe(1);

      const remaining = await db.getRepository(NotificationRecord).find();
      expect(remaining.map((n) => n.id)).toEqual(
        expect.arrayContaining([kept.id, otherOrg.id]),
      );
      expect(remaining).toHaveLength(2);
      expect(remaining.map((n) => n.id)).not.toContain(expired.id);
    });
  });
});
