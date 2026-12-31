import { Inject, Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { ContextService } from 'src/common/context/services/context.service';
import { getRequiredUserContext } from 'src/common/context/required-context';
import {
  MESSAGES_REPOSITORY,
  MessagesRepository,
} from 'src/domain/messages/application/ports/messages.repository.port';
import {
  MessageNotEditableError,
  MessageNotFoundError,
  UnexpectedMessageEditError,
} from 'src/domain/messages/application/messages.errors';
import { MessageContentInvalidError } from 'src/domain/messages/domain/messages.errors';
import { UserMessage } from 'src/domain/messages/domain/messages/user-message.entity';
import { GetEffectiveLanguageModelsUseCase } from 'src/domain/models/application/use-cases/get-effective-language-models/get-effective-language-models.use-case';
import { GetEffectiveLanguageModelsQuery } from 'src/domain/models/application/use-cases/get-effective-language-models/get-effective-language-models.query';
import { isEffectivelyAnonymous } from 'src/domain/models/domain/permitted-model.entity';
import { AnonymizeTextForThreadUseCase } from 'src/domain/thread-pii-masks/application/use-cases/anonymize-text-for-thread/anonymize-text-for-thread.use-case';
import { AnonymizeTextForThreadCommand } from 'src/domain/thread-pii-masks/application/use-cases/anonymize-text-for-thread/anonymize-text-for-thread.command';
import type {
  EditUserMessageCommand,
  EditedMessageChat,
} from './edit-user-message.command';

/**
 * Replaces the text of a prompt the user sent. Nothing else in the chat
 * changes: the answers stay as they were, later runs read the new text.
 */
@Injectable()
export class EditUserMessageUseCase {
  private readonly logger = new Logger(EditUserMessageUseCase.name);

  constructor(
    private readonly contextService: ContextService,
    @Inject(MESSAGES_REPOSITORY)
    private readonly messagesRepository: MessagesRepository,
    private readonly getEffectiveLanguageModelsUseCase: GetEffectiveLanguageModelsUseCase,
    private readonly anonymizeTextForThreadUseCase: AnonymizeTextForThreadUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedMessageEditError)
  async execute(command: EditUserMessageCommand): Promise<void> {
    this.logger.log(
      { threadId: command.chat.id, messageId: command.messageId },
      'Editing user message',
    );
    const principal = getRequiredUserContext(this.contextService);
    if (!command.text.trim()) {
      throw new MessageContentInvalidError('Message text must not be empty');
    }
    const message = await this.findEditableMessage(command);
    const text = await this.storedText(command.chat, command.text, principal);
    await this.messagesRepository.updateContent(message.withEditedText(text));
  }

  private async findEditableMessage(
    command: EditUserMessageCommand,
  ): Promise<UserMessage> {
    const message = await this.messagesRepository.findById(command.messageId);
    if (message?.threadId !== command.chat.id) {
      throw new MessageNotFoundError(command.messageId);
    }
    if (!(message instanceof UserMessage) || !message.isEditable()) {
      throw new MessageNotEditableError(command.messageId);
    }
    return message;
  }

  private async storedText(
    chat: EditedMessageChat,
    text: string,
    principal: { userId: UUID; orgId: UUID },
  ): Promise<string> {
    if (!(await this.isAnonymous(chat, principal))) return text;
    const anonymized = await this.anonymizeTextForThreadUseCase.execute(
      new AnonymizeTextForThreadCommand(text, principal.orgId, chat.id),
    );
    return anonymized.anonymizedText;
  }

  /**
   * Loads the grants only when the chat itself doesn't settle it; a chat
   * without a model counts as anonymous.
   */
  private async isAnonymous(
    chat: EditedMessageChat,
    { userId, orgId }: { userId: UUID; orgId: UUID },
  ): Promise<boolean> {
    if (chat.isAnonymous || !chat.modelId) return true;
    const { models } = await this.getEffectiveLanguageModelsUseCase.execute(
      new GetEffectiveLanguageModelsQuery(orgId, userId),
    );
    const permit = models.find(({ model }) => model.id === chat.modelId);
    return isEffectivelyAnonymous(chat.isAnonymous, permit);
  }
}
