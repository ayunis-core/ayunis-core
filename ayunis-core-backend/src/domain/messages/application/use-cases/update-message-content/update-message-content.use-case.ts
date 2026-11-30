import { Inject, Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import {
  MESSAGES_REPOSITORY,
  MessagesRepository,
} from 'src/domain/messages/application/ports/messages.repository';
import { UnexpectedMessageUpdateError } from 'src/domain/messages/application/messages.errors';
import { UpdateMessageContentCommand } from './update-message-content.command';

@Injectable()
export class UpdateMessageContentUseCase {
  private readonly logger = new Logger(UpdateMessageContentUseCase.name);

  constructor(
    @Inject(MESSAGES_REPOSITORY)
    private readonly messagesRepository: MessagesRepository,
  ) {}

  @HandleUnexpectedErrors(UnexpectedMessageUpdateError)
  async execute(command: UpdateMessageContentCommand): Promise<void> {
    this.logger.log(
      {
        messageId: command.message.id,
        threadId: command.message.threadId,
      },
      'Updating message content',
    );
    await this.messagesRepository.updateContent(command.message);
  }
}
