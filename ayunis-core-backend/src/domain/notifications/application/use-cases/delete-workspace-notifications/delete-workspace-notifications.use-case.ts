import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { NotificationsRepository } from 'src/domain/notifications/application/ports/notifications.repository.port';
import { UnexpectedNotificationError } from 'src/domain/notifications/application/notifications.errors';
import { DeleteWorkspaceNotificationsCommand } from './delete-workspace-notifications.command';

/**
 * Deletes a user's notifications about a workspace once they no longer
 * belong to it, so none of them links to a workspace they cannot open.
 * Returns how many were deleted.
 */
@Injectable()
export class DeleteWorkspaceNotificationsUseCase {
  private readonly logger = new Logger(
    DeleteWorkspaceNotificationsUseCase.name,
  );

  constructor(
    private readonly notificationsRepository: NotificationsRepository,
  ) {}

  @HandleUnexpectedErrors(UnexpectedNotificationError)
  async execute(command: DeleteWorkspaceNotificationsCommand): Promise<number> {
    this.logger.log(
      { userId: command.userId, workspaceId: command.workspaceId },
      'Deleting workspace notifications',
    );
    return this.notificationsRepository.deleteByUserIdAndWorkspaceId(
      command.userId,
      command.workspaceId,
    );
  }
}
