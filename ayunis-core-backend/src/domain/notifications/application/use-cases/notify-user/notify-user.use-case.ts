import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedNotificationError } from 'src/domain/notifications/application/notifications.errors';
import { NotifyUsersCommand } from 'src/domain/notifications/application/use-cases/notify-users/notify-users.command';
import { NotifyUsersUseCase } from 'src/domain/notifications/application/use-cases/notify-users/notify-users.use-case';
import type { Notification } from 'src/domain/notifications/domain/notification.entity';
import type { NotifyUserCommand } from './notify-user.command';

/** `NotifyUsersUseCase` for a single recipient. */
@Injectable()
export class NotifyUserUseCase {
  private readonly logger = new Logger(NotifyUserUseCase.name);

  constructor(private readonly notifyUsersUseCase: NotifyUsersUseCase) {}

  @HandleUnexpectedErrors(UnexpectedNotificationError)
  async execute(command: NotifyUserCommand): Promise<Notification> {
    const { userId, ...notification } = command;
    this.logger.log(
      { userId, subject: command.subject.kind },
      'Notifying user',
    );
    const [created] = await this.notifyUsersUseCase.execute(
      new NotifyUsersCommand({ ...notification, userIds: [userId] }),
    );
    return created;
  }
}
