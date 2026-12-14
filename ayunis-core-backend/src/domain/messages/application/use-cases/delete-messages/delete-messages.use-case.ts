import { Inject, Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import {
  MESSAGES_REPOSITORY,
  MessagesRepository,
} from 'src/domain/messages/application/ports/messages.repository.port';
import { UnexpectedMessageDeletionError } from 'src/domain/messages/application/messages.errors';
import { DeleteMessagesCommand } from './delete-messages.command';

/**
 * Deletes messages of one thread in a single statement, so they are either
 * all gone or all kept. Not scoped to a user: the caller already holds the
 * thread.
 */
@Injectable()
export class DeleteMessagesUseCase {
  private readonly logger = new Logger(DeleteMessagesUseCase.name);

  constructor(
    @Inject(MESSAGES_REPOSITORY)
    private readonly messagesRepository: MessagesRepository,
  ) {}

  @HandleUnexpectedErrors(UnexpectedMessageDeletionError)
  async execute(command: DeleteMessagesCommand): Promise<void> {
    this.logger.log(
      { threadId: command.threadId, count: command.messageIds.length },
      'Deleting messages',
    );
    await this.messagesRepository.deleteManyInThread(
      command.threadId,
      command.messageIds,
    );
  }
}
