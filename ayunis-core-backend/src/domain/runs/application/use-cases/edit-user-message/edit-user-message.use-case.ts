import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { ContextService } from 'src/common/context/services/context.service';
import { getRequiredUserContext } from 'src/common/context/required-context';
import type { Thread } from 'src/domain/threads/domain/thread.entity';
import { FindThreadUseCase } from 'src/domain/threads/application/use-cases/find-thread/find-thread.use-case';
import { FindThreadQuery } from 'src/domain/threads/application/use-cases/find-thread/find-thread.query';
import { UserMessage } from 'src/domain/messages/domain/messages/user-message.entity';
import {
  MessageContentInvalidError,
  MessageNotEditableError,
  MessageNotFoundError,
} from 'src/domain/messages/application/messages.errors';
import { UpdateMessageContentUseCase } from 'src/domain/messages/application/use-cases/update-message-content/update-message-content.use-case';
import { UpdateMessageContentCommand } from 'src/domain/messages/application/use-cases/update-message-content/update-message-content.command';
import { AnonymizeTextForThreadUseCase } from 'src/domain/thread-pii-masks/application/use-cases/anonymize-text-for-thread/anonymize-text-for-thread.use-case';
import { EffectiveRunModelResolverService } from 'src/domain/runs/application/services/effective-run-model-resolver.service';
import { anonymizeUserText } from 'src/domain/runs/application/helpers/anonymize-user-text.helper';
import {
  RunNoModelFoundError,
  UnexpectedRunError,
} from 'src/domain/runs/application/runs.errors';
import { EditUserMessageCommand } from './edit-user-message.command';

/**
 * Replaces the text of a prompt the user sent. Nothing else in the chat
 * changes: the answers stay as they were, later runs read the new text.
 */
@Injectable()
export class EditUserMessageUseCase {
  private readonly logger = new Logger(EditUserMessageUseCase.name);

  constructor(
    private readonly contextService: ContextService,
    private readonly findThreadUseCase: FindThreadUseCase,
    private readonly effectiveRunModelResolver: EffectiveRunModelResolverService,
    private readonly anonymizeTextForThreadUseCase: AnonymizeTextForThreadUseCase,
    private readonly updateMessageContentUseCase: UpdateMessageContentUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRunError)
  async execute(command: EditUserMessageCommand): Promise<void> {
    this.logger.log(
      { threadId: command.threadId, messageId: command.messageId },
      'Editing user message',
    );
    const principal = getRequiredUserContext(this.contextService);
    const { thread } = await this.findThreadUseCase.execute(
      new FindThreadQuery(command.threadId),
    );
    const message = this.findEditableMessage(thread, command.messageId);
    if (!command.text.trim()) {
      throw new MessageContentInvalidError('Message text must not be empty');
    }
    const text = await this.storedText(thread, command.text, principal);
    await this.updateMessageContentUseCase.execute(
      new UpdateMessageContentCommand(message.withEditedText(text)),
    );
  }

  private findEditableMessage(thread: Thread, messageId: UUID): UserMessage {
    const message = thread.messages.find(({ id }) => id === messageId);
    if (!message) throw new MessageNotFoundError(messageId);
    if (!(message instanceof UserMessage) || !message.isEditable()) {
      throw new MessageNotEditableError(messageId);
    }
    return message;
  }

  private async storedText(
    thread: Thread,
    text: string,
    principal: { userId: UUID; orgId: UUID },
  ): Promise<string> {
    if (!(await this.isAnonymous(thread, principal))) return text;
    const anonymized = await anonymizeUserText(
      this.anonymizeTextForThreadUseCase,
      { text, orgId: principal.orgId, threadId: thread.id },
    );
    return anonymized.anonymizedText;
  }

  /** The rule runs apply; without a current grant it fails closed. */
  private async isAnonymous(
    thread: Thread,
    { userId, orgId }: { userId: UUID; orgId: UUID },
  ): Promise<boolean> {
    if (thread.isAnonymous || !thread.model) return true;
    try {
      const permit = await this.effectiveRunModelResolver.resolve({
        storedPermit: thread.model,
        userId,
        orgId,
      });
      return permit.anonymousOnly;
    } catch (error) {
      if (error instanceof RunNoModelFoundError) return true;
      throw error;
    }
  }
}
