import type { UUID } from 'crypto';
import type { NotificationSubject } from 'src/domain/notifications/domain/notification-subject.enum';

export interface RoutineNotificationSubject {
  kind: NotificationSubject.ROUTINE;
  routineId: UUID | null;
  /** The run's thread, if the run got that far. */
  routineThreadId: UUID | null;
  /** A failed run (`routine_error`) rather than the routine's finding (`routine`). */
  failed: boolean;
  /** At most this many notifications per run, counted on its routine thread. */
  limitPerRun?: number;
}

export interface WorkspaceNotificationSubject {
  kind: NotificationSubject.WORKSPACE;
  workspaceId: UUID;
}

export interface SkillNotificationSubject {
  kind: NotificationSubject.SKILL;
  skillId: UUID;
}

export interface TeamNotificationSubject {
  kind: NotificationSubject.TEAM;
  teamId: UUID;
}

export interface IntegrationNotificationSubject {
  kind: NotificationSubject.INTEGRATION;
  mcpIntegrationId: UUID;
}

export interface KnowledgeBaseNotificationSubject {
  kind: NotificationSubject.KNOWLEDGE_BASE;
  knowledgeBaseId: UUID;
}

/** What every recipient's notification links to; it decides the type. */
export type NotifyUsersSubject =
  | RoutineNotificationSubject
  | WorkspaceNotificationSubject
  | SkillNotificationSubject
  | TeamNotificationSubject
  | IntegrationNotificationSubject
  | KnowledgeBaseNotificationSubject;

/** The subjects of changes in the organization, all of type `organization`. */
export type OrganizationNotificationSubject = Exclude<
  NotifyUsersSubject,
  RoutineNotificationSubject
>;

/** The same notification for every recipient, all of the given organization. */
export class NotifyUsersCommand {
  readonly userIds: UUID[];
  readonly orgId: UUID;
  readonly subject: NotifyUsersSubject;
  readonly headline: string;
  readonly subheadline: string | null;
  readonly body: string;

  constructor(params: {
    userIds: UUID[];
    orgId: UUID;
    subject: NotifyUsersSubject;
    headline: string;
    subheadline?: string | null;
    body: string;
  }) {
    this.userIds = params.userIds;
    this.orgId = params.orgId;
    this.subject = params.subject;
    this.headline = params.headline;
    this.subheadline = params.subheadline ?? null;
    this.body = params.body;
  }
}
