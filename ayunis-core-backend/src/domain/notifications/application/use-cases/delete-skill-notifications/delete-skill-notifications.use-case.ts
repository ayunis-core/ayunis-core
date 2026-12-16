import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { NotificationsRepository } from 'src/domain/notifications/application/ports/notifications.repository.port';
import { UnexpectedNotificationError } from 'src/domain/notifications/application/notifications.errors';
import { DeleteSkillNotificationsCommand } from './delete-skill-notifications.command';

/**
 * Deletes the notifications about a skill of users who can no longer use
 * it, in one statement. Returns how many were deleted.
 */
@Injectable()
export class DeleteSkillNotificationsUseCase {
  private readonly logger = new Logger(DeleteSkillNotificationsUseCase.name);

  constructor(
    private readonly notificationsRepository: NotificationsRepository,
  ) {}

  @HandleUnexpectedErrors(UnexpectedNotificationError)
  async execute(command: DeleteSkillNotificationsCommand): Promise<number> {
    this.logger.log(
      { skillId: command.skillId, users: command.userIds.length },
      'Deleting skill notifications',
    );
    return this.notificationsRepository.deleteBySkillIdAndUserIds(
      command.skillId,
      command.userIds,
    );
  }
}
