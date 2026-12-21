import type { UUID } from 'crypto';
import {
  TEST_ORG_ID,
  TEST_USER_ID,
} from 'src/common/context/testing/context.fixtures';
import { Paginated } from 'src/common/pagination/paginated.entity';
import type { NotificationsRepository } from 'src/domain/notifications/application/ports/notifications.repository.port';
import {
  IntegrationNotification,
  KnowledgeBaseNotification,
  type Notification,
  RoutineNotification,
  SkillNotification,
  TeamNotification,
  WorkspaceNotification,
} from 'src/domain/notifications/domain/notification.entity';
import { NotificationType } from 'src/domain/notifications/domain/notification-type.enum';

export { TEST_ORG_ID, TEST_USER_ID };
export const TEST_NOTIFICATION_ID =
  '66666666-6666-4666-8666-666666666666' as UUID;
export const TEST_ROUTINE_ID = '44444444-4444-4444-8444-444444444444' as UUID;
export const TEST_ROUTINE_THREAD_ID =
  '77777777-7777-4777-8777-777777777777' as UUID;
export const TEST_WORKSPACE_ID = '88888888-8888-4888-8888-888888888888' as UUID;
export const TEST_SKILL_ID = '99999999-9999-4999-8999-999999999999' as UUID;
export const TEST_TEAM_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' as UUID;
export const TEST_MCP_INTEGRATION_ID =
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' as UUID;
export const TEST_KNOWLEDGE_BASE_ID =
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc' as UUID;

/** A routine's finding, the most common notification. */
export function aNotification(
  overrides: Partial<ConstructorParameters<typeof RoutineNotification>[0]> = {},
): RoutineNotification {
  return new RoutineNotification({
    id: TEST_NOTIFICATION_ID,
    userId: TEST_USER_ID,
    orgId: TEST_ORG_ID,
    type: NotificationType.ROUTINE,
    headline: 'Neue Verordnung zur Grundsteuer',
    subheadline: 'GVBl. NRW vom 07.11.2026',
    body: 'Die [Verordnung](https://recht.nrw.de/gvbl/2026-11-07) ändert die Hebesätze ab 2027.',
    routineId: TEST_ROUTINE_ID,
    routineThreadId: TEST_ROUTINE_THREAD_ID,
    createdAt: new Date('2026-11-07T06:35:00.000Z'),
    ...overrides,
  });
}

export function aWorkspaceNotification(
  overrides: Partial<
    ConstructorParameters<typeof WorkspaceNotification>[0]
  > = {},
): WorkspaceNotification {
  return new WorkspaceNotification({
    id: TEST_NOTIFICATION_ID,
    userId: TEST_USER_ID,
    orgId: TEST_ORG_ID,
    headline: 'Sie wurden zu einem Arbeitsbereich hinzugefügt',
    subheadline: 'Bürgeranfragen',
    body: 'Clara Weber hat Sie zum Arbeitsbereich „Bürgeranfragen“ hinzugefügt.',
    workspaceId: TEST_WORKSPACE_ID,
    createdAt: new Date('2026-11-07T06:35:00.000Z'),
    ...overrides,
  });
}

export function aSkillNotification(
  overrides: Partial<ConstructorParameters<typeof SkillNotification>[0]> = {},
): SkillNotification {
  return new SkillNotification({
    id: TEST_NOTIFICATION_ID,
    userId: TEST_USER_ID,
    orgId: TEST_ORG_ID,
    headline: 'Neue Fähigkeit für Sie verfügbar',
    subheadline: 'Bürgerbriefe',
    body: 'Ihre Organisation hat die Fähigkeit „Bürgerbriefe“ für Sie hinzugefügt.',
    skillId: TEST_SKILL_ID,
    createdAt: new Date('2026-11-07T06:35:00.000Z'),
    ...overrides,
  });
}

export function aTeamNotification(
  overrides: Partial<ConstructorParameters<typeof TeamNotification>[0]> = {},
): TeamNotification {
  return new TeamNotification({
    id: TEST_NOTIFICATION_ID,
    userId: TEST_USER_ID,
    orgId: TEST_ORG_ID,
    headline: 'Sie wurden zu einem Team hinzugefügt',
    subheadline: 'Bauamt',
    body: 'Sie wurden zum Team „Bauamt“ hinzugefügt.',
    teamId: TEST_TEAM_ID,
    createdAt: new Date('2026-11-07T06:35:00.000Z'),
    ...overrides,
  });
}

export function anIntegrationNotification(
  overrides: Partial<
    ConstructorParameters<typeof IntegrationNotification>[0]
  > = {},
): IntegrationNotification {
  return new IntegrationNotification({
    id: TEST_NOTIFICATION_ID,
    userId: TEST_USER_ID,
    orgId: TEST_ORG_ID,
    headline: 'Neue Integration für Sie verfügbar',
    subheadline: 'Ratsinformationssystem',
    body: 'Ihre Organisation hat die Integration „Ratsinformationssystem“ hinzugefügt. Aktivieren Sie sie in Ihren Kontoeinstellungen.',
    mcpIntegrationId: TEST_MCP_INTEGRATION_ID,
    createdAt: new Date('2026-11-07T06:35:00.000Z'),
    ...overrides,
  });
}

export function aKnowledgeBaseNotification(
  overrides: Partial<
    ConstructorParameters<typeof KnowledgeBaseNotification>[0]
  > = {},
): KnowledgeBaseNotification {
  return new KnowledgeBaseNotification({
    id: TEST_NOTIFICATION_ID,
    userId: TEST_USER_ID,
    orgId: TEST_ORG_ID,
    headline: 'Neue Wissenssammlung für Sie verfügbar',
    subheadline: 'Satzungen und Verordnungen',
    body: 'Ihre Organisation hat die Wissenssammlung „Satzungen und Verordnungen“ für Sie hinzugefügt.',
    knowledgeBaseId: TEST_KNOWLEDGE_BASE_ID,
    createdAt: new Date('2026-11-07T06:35:00.000Z'),
    ...overrides,
  });
}

export function createMockNotificationsRepository(): jest.Mocked<NotificationsRepository> {
  return {
    createMany: jest.fn().mockResolvedValue(undefined),
    createWithinRoutineThreadLimit: jest.fn().mockResolvedValue(true),
    findById: jest.fn().mockResolvedValue(null),
    findPageByUserId: jest.fn().mockResolvedValue(
      new Paginated<Notification>({
        data: [],
        limit: 20,
        offset: 0,
        total: 0,
      }),
    ),
    countUnreadByType: jest.fn().mockResolvedValue([]),
    markRead: jest.fn().mockResolvedValue(null),
    markUnread: jest.fn().mockResolvedValue(null),
    markAllRead: jest.fn().mockResolvedValue(0),
    countByOrgCreatedBefore: jest.fn().mockResolvedValue(0),
    deleteByOrgCreatedBefore: jest.fn().mockResolvedValue(0),
    deleteByUserIdAndWorkspaceId: jest.fn().mockResolvedValue(0),
    deleteByUserIdAboutTeam: jest.fn().mockResolvedValue(0),
    deleteBySkillIdAndUserIds: jest.fn().mockResolvedValue(0),
    deleteByKnowledgeBaseIdAndUserIds: jest.fn().mockResolvedValue(0),
  };
}
