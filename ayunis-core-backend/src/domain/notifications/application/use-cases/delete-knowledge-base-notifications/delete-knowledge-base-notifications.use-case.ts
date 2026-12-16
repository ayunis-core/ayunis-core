import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { NotificationsRepository } from 'src/domain/notifications/application/ports/notifications.repository.port';
import { UnexpectedNotificationError } from 'src/domain/notifications/application/notifications.errors';
import { DeleteKnowledgeBaseNotificationsCommand } from './delete-knowledge-base-notifications.command';

/**
 * Deletes the notifications about a knowledge base of users who can no longer
 * read it, in one statement. Returns how many were deleted.
 */
@Injectable()
export class DeleteKnowledgeBaseNotificationsUseCase {
  private readonly logger = new Logger(
    DeleteKnowledgeBaseNotificationsUseCase.name,
  );

  constructor(
    private readonly notificationsRepository: NotificationsRepository,
  ) {}

  @HandleUnexpectedErrors(UnexpectedNotificationError)
  async execute(
    command: DeleteKnowledgeBaseNotificationsCommand,
  ): Promise<number> {
    this.logger.log(
      {
        knowledgeBaseId: command.knowledgeBaseId,
        users: command.userIds.length,
      },
      'Deleting knowledge base notifications',
    );
    return this.notificationsRepository.deleteByKnowledgeBaseIdAndUserIds(
      command.knowledgeBaseId,
      command.userIds,
    );
  }
}
