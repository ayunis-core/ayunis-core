import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { NotificationsRepository } from 'src/domain/notifications/application/ports/notifications.repository.port';
import { UnexpectedNotificationError } from 'src/domain/notifications/application/notifications.errors';
import { DeleteTeamNotificationsCommand } from './delete-team-notifications.command';

/**
 * Deletes a user's notifications about a team and about the skills the team
 * owns once they no longer belong to it, so none of them links to something
 * they cannot open. Returns how many were deleted.
 */
@Injectable()
export class DeleteTeamNotificationsUseCase {
  private readonly logger = new Logger(DeleteTeamNotificationsUseCase.name);

  constructor(
    private readonly notificationsRepository: NotificationsRepository,
  ) {}

  @HandleUnexpectedErrors(UnexpectedNotificationError)
  async execute(command: DeleteTeamNotificationsCommand): Promise<number> {
    this.logger.log(
      { userId: command.userId, teamId: command.teamId },
      'Deleting team notifications',
    );
    return this.notificationsRepository.deleteByUserIdAboutTeam(
      command.userId,
      command.teamId,
    );
  }
}
