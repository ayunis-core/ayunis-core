import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { NotificationsRepository } from 'src/domain/notifications/application/ports/notifications.repository';
import { UnexpectedNotificationError } from 'src/domain/notifications/application/notifications.errors';
import type { NotificationText } from 'src/domain/notifications/application/util/valid-notification-text';
import { validNotificationText } from 'src/domain/notifications/application/util/valid-notification-text';
import {
  type Notification,
  WorkspaceNotification,
} from 'src/domain/notifications/domain/notification.entity';
import type {
  NotifyUsersCommand,
  NotifyUsersSubject,
} from './notify-users.command';

/**
 * Sends one notification to several users in a single insert, so the number
 * of recipients never multiplies the statements.
 */
@Injectable()
export class NotifyUsersUseCase {
  private readonly logger = new Logger(NotifyUsersUseCase.name);

  constructor(
    private readonly notificationsRepository: NotificationsRepository,
  ) {}

  @HandleUnexpectedErrors(UnexpectedNotificationError)
  async execute(command: NotifyUsersCommand): Promise<void> {
    const userIds = [...new Set(command.userIds)];
    this.logger.log(
      { recipients: userIds.length, subject: command.subject },
      'Notifying users',
    );
    const text = validNotificationText(command);
    if (userIds.length === 0) return;

    const createdAt = new Date();
    await this.notificationsRepository.createMany(
      userIds.map((userId) =>
        notificationAbout(command.subject, {
          userId,
          orgId: command.orgId,
          ...text,
          createdAt,
        }),
      ),
    );
  }
}

function notificationAbout(
  subject: NotifyUsersSubject,
  params: NotificationText & { userId: UUID; orgId: UUID; createdAt: Date },
): Notification {
  return new WorkspaceNotification({
    ...params,
    workspaceId: subject.workspaceId,
  });
}
