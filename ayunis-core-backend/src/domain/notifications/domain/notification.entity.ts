import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import type { NotificationMedia } from './notification-media';
import { NotificationSubject } from './notification-subject.enum';
import { NotificationType } from './notification-type.enum';

interface NotificationParams {
  id?: UUID;
  userId: UUID;
  orgId: UUID;
  headline: string;
  subheadline?: string | null;
  body: string;
  media?: NotificationMedia | null;
  readAt?: Date | null;
  createdAt?: Date;
}

/**
 * A message in a user's inbox. Subclasses add what it links to: the
 * `subject` says which one, the `type` is the inbox category.
 */
export abstract class Notification {
  readonly id: UUID;
  /** The recipient; only they can read the notification. */
  readonly userId: UUID;
  readonly orgId: UUID;
  readonly subject: NotificationSubject;
  readonly type: NotificationType;
  readonly headline: string;
  readonly subheadline: string | null;
  /** Markdown; may contain links. */
  readonly body: string;
  readonly media: NotificationMedia | null;
  readonly readAt: Date | null;
  readonly createdAt: Date;

  protected constructor(
    params: NotificationParams & {
      subject: NotificationSubject;
      type: NotificationType;
    },
  ) {
    this.id = params.id ?? randomUUID();
    this.userId = params.userId;
    this.orgId = params.orgId;
    this.subject = params.subject;
    this.type = params.type;
    this.headline = params.headline;
    this.subheadline = params.subheadline ?? null;
    this.body = params.body;
    this.media = params.media ?? null;
    this.readAt = params.readAt ?? null;
    this.createdAt = params.createdAt ?? new Date();
  }
}

export type RoutineNotificationType =
  NotificationType.ROUTINE | NotificationType.ROUTINE_ERROR;

/**
 * Posted by or about a routine run. Deleting the routine or its thread keeps
 * the notification and drops only that link.
 */
export class RoutineNotification extends Notification {
  declare readonly type: RoutineNotificationType;
  readonly routineId: UUID | null;
  readonly routineThreadId: UUID | null;

  constructor(
    params: NotificationParams & {
      type: RoutineNotificationType;
      routineId: UUID | null;
      routineThreadId?: UUID | null;
    },
  ) {
    super({ ...params, subject: NotificationSubject.ROUTINE });
    this.routineId = params.routineId;
    this.routineThreadId = params.routineThreadId ?? null;
  }
}

/**
 * Tells a user about a change to a workspace, such as being added to it.
 * Deleting the workspace deletes the notification.
 */
export class WorkspaceNotification extends Notification {
  declare readonly type: NotificationType.ORGANIZATION;
  readonly workspaceId: UUID;

  constructor(params: NotificationParams & { workspaceId: UUID }) {
    super({
      ...params,
      subject: NotificationSubject.WORKSPACE,
      type: NotificationType.ORGANIZATION,
    });
    this.workspaceId = params.workspaceId;
  }
}

/**
 * Tells a user that a skill was made available to them. Deleting the skill
 * deletes the notification.
 */
export class SkillNotification extends Notification {
  declare readonly type: NotificationType.ORGANIZATION;
  readonly skillId: UUID;

  constructor(params: NotificationParams & { skillId: UUID }) {
    super({
      ...params,
      subject: NotificationSubject.SKILL,
      type: NotificationType.ORGANIZATION,
    });
    this.skillId = params.skillId;
  }
}

/**
 * Tells a user that they were added to a team. Deleting the team deletes the
 * notification.
 */
export class TeamNotification extends Notification {
  declare readonly type: NotificationType.ORGANIZATION;
  readonly teamId: UUID;

  constructor(params: NotificationParams & { teamId: UUID }) {
    super({
      ...params,
      subject: NotificationSubject.TEAM,
      type: NotificationType.ORGANIZATION,
    });
    this.teamId = params.teamId;
  }
}

/**
 * Tells a user that an integration they have to set up themselves was added.
 * Deleting the integration deletes the notification.
 */
export class IntegrationNotification extends Notification {
  declare readonly type: NotificationType.ORGANIZATION;
  readonly mcpIntegrationId: UUID;

  constructor(params: NotificationParams & { mcpIntegrationId: UUID }) {
    super({
      ...params,
      subject: NotificationSubject.INTEGRATION,
      type: NotificationType.ORGANIZATION,
    });
    this.mcpIntegrationId = params.mcpIntegrationId;
  }
}

/**
 * Tells a user that a knowledge base was made available to them. Deleting the
 * knowledge base deletes the notification.
 */
export class KnowledgeBaseNotification extends Notification {
  declare readonly type: NotificationType.ORGANIZATION;
  readonly knowledgeBaseId: UUID;

  constructor(params: NotificationParams & { knowledgeBaseId: UUID }) {
    super({
      ...params,
      subject: NotificationSubject.KNOWLEDGE_BASE,
      type: NotificationType.ORGANIZATION,
    });
    this.knowledgeBaseId = params.knowledgeBaseId;
  }
}
