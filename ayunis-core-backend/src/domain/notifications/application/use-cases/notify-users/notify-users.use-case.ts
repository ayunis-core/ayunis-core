import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { NotificationsRepository } from 'src/domain/notifications/application/ports/notifications.repository.port';
import {
  NotificationInvalidError,
  NotificationLimitReachedError,
  UnexpectedNotificationError,
} from 'src/domain/notifications/application/notifications.errors';
import { assertNever } from 'src/common/util/assert-never';
import {
  IntegrationNotification,
  KnowledgeBaseNotification,
  type Notification,
  RoutineNotification,
  SkillNotification,
  TeamNotification,
  WorkspaceNotification,
} from 'src/domain/notifications/domain/notification.entity';
import { NotificationSubject } from 'src/domain/notifications/domain/notification-subject.enum';
import {
  notificationTextViolation,
  trimNotificationText,
  type NotificationText,
} from 'src/domain/notifications/domain/notification-text';
import { NotificationType } from 'src/domain/notifications/domain/notification-type.enum';
import type {
  NotifyUsersCommand,
  OrganizationNotificationSubject,
  RoutineNotificationSubject,
} from './notify-users.command';

type NotificationParams = NotificationText & {
  userId: UUID;
  orgId: UUID;
  createdAt: Date;
};

/**
 * The one way to send notifications: the same one to several users in a
 * single insert, so the number of recipients never multiplies the
 * statements. `NotifyUserUseCase` sends to one.
 */
@Injectable()
export class NotifyUsersUseCase {
  private readonly logger = new Logger(NotifyUsersUseCase.name);

  constructor(
    private readonly notificationsRepository: NotificationsRepository,
  ) {}

  @HandleUnexpectedErrors(UnexpectedNotificationError)
  async execute(command: NotifyUsersCommand): Promise<Notification[]> {
    const userIds = [...new Set(command.userIds)];
    const { subject } = command;
    this.logger.log(
      { recipients: userIds.length, subject: subject.kind },
      'Notifying users',
    );
    const violation = notificationTextViolation(command);
    if (violation) throw new NotificationInvalidError(violation);
    if (userIds.length === 0) return [];

    const text = trimNotificationText(command);
    const createdAt = new Date();
    const params = userIds.map((userId) => ({
      userId,
      orgId: command.orgId,
      ...text,
      createdAt,
    }));
    if (subject.kind === NotificationSubject.ROUTINE) {
      return this.notifyAboutRoutine(subject, params);
    }
    const notifications = params.map((recipient) =>
      organizationNotification(subject, recipient),
    );
    await this.notificationsRepository.createMany(notifications);
    return notifications;
  }

  private async notifyAboutRoutine(
    subject: RoutineNotificationSubject,
    params: NotificationParams[],
  ): Promise<RoutineNotification[]> {
    const notifications = params.map(
      (recipient) =>
        new RoutineNotification({
          ...recipient,
          type: subject.failed
            ? NotificationType.ROUTINE_ERROR
            : NotificationType.ROUTINE,
          routineId: subject.routineId,
          routineThreadId: subject.routineThreadId,
        }),
    );
    if (subject.limitPerRun === undefined) {
      await this.notificationsRepository.createMany(notifications);
      return notifications;
    }
    const { routineThreadId, limitPerRun } = subject;
    if (!routineThreadId) {
      throw new NotificationInvalidError(
        'a limit needs a routine thread to count against',
      );
    }
    const created =
      await this.notificationsRepository.createWithinRoutineThreadLimit(
        notifications,
        routineThreadId,
        limitPerRun,
      );
    if (!created) {
      throw new NotificationLimitReachedError(limitPerRun, { routineThreadId });
    }
    return notifications;
  }
}

function organizationNotification(
  subject: OrganizationNotificationSubject,
  recipient: NotificationParams,
): Notification {
  switch (subject.kind) {
    case NotificationSubject.WORKSPACE:
      return new WorkspaceNotification({
        ...recipient,
        workspaceId: subject.workspaceId,
      });
    case NotificationSubject.SKILL:
      return new SkillNotification({ ...recipient, skillId: subject.skillId });
    case NotificationSubject.TEAM:
      return new TeamNotification({ ...recipient, teamId: subject.teamId });
    case NotificationSubject.INTEGRATION:
      return new IntegrationNotification({
        ...recipient,
        mcpIntegrationId: subject.mcpIntegrationId,
      });
    case NotificationSubject.KNOWLEDGE_BASE:
      return new KnowledgeBaseNotification({
        ...recipient,
        knowledgeBaseId: subject.knowledgeBaseId,
      });
    default:
      return assertNever(subject);
  }
}
