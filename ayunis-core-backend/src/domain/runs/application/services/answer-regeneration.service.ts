import { Injectable } from '@nestjs/common';
import type { Message } from 'src/domain/messages/domain/message.entity';
import { UserMessage } from 'src/domain/messages/domain/messages/user-message.entity';
import { ToolResultMessage } from 'src/domain/messages/domain/messages/tool-result-message.entity';
import { ToolUseMessageContent } from 'src/domain/messages/domain/message-contents/tool-use.message-content.entity';
import { DeleteMessagesUseCase } from 'src/domain/messages/application/use-cases/delete-messages/delete-messages.use-case';
import { DeleteMessagesCommand } from 'src/domain/messages/application/use-cases/delete-messages/delete-messages.command';
import type { Thread } from 'src/domain/threads/domain/thread.entity';
import { UpdateThreadContextTokensUseCase } from 'src/domain/threads/application/use-cases/update-thread-context-tokens/update-thread-context-tokens.use-case';
import { UpdateThreadContextTokensCommand } from 'src/domain/threads/application/use-cases/update-thread-context-tokens/update-thread-context-tokens.command';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import { TokenPricing } from 'src/iam/quotas/application/models/call-pricing.model';
import { AdmitPaidCallCommand } from 'src/iam/quotas/application/use-cases/admit-paid-call/admit-paid-call.command';
import { AdmitPaidCallUseCase } from 'src/iam/quotas/application/use-cases/admit-paid-call/admit-paid-call.use-case';
import { RunInvalidInputError } from 'src/domain/runs/application/runs.errors';
import type { PreparedRun } from 'src/domain/runs/application/models/run-assembly.model';

/**
 * Replaces the thread's last answer: it is deleted, and the run answers the
 * last user message again on the history before.
 */
@Injectable()
export class AnswerRegenerationService {
  constructor(
    private readonly admitPaidCallUseCase: AdmitPaidCallUseCase,
    private readonly deleteMessagesUseCase: DeleteMessagesUseCase,
    private readonly updateThreadContextTokensUseCase: UpdateThreadContextTokensUseCase,
  ) {}

  validate(thread: Thread): void {
    if (lastAnswer(thread.messages).length === 0) {
      throw new RunInvalidInputError('There is no answer to regenerate');
    }
  }

  /**
   * Deletes the last answer and takes it out of the run's thread. Credits are
   * checked right before: the run's own credit gate only checks before the
   * model call, when the old answer would already be gone.
   */
  async removeLastAnswer(
    prepared: Pick<PreparedRun, 'thread' | 'model' | 'userId' | 'orgId'>,
  ): Promise<void> {
    const { thread } = prepared;
    await this.admitPaidCallUseCase.execute(
      new AdmitPaidCallCommand(
        {
          organizationId: prepared.orgId,
          attribution: Attribution.user(prepared.userId),
          category: UsageCategory.CHAT,
        },
        TokenPricing.of(prepared.model),
      ),
    );
    // The measured context size still counts the answer. Cleared first, so a
    // failed delete leaves only an estimate behind.
    await this.updateThreadContextTokensUseCase.execute(
      new UpdateThreadContextTokensCommand({
        threadId: thread.id,
        contextTokens: 0,
      }),
    );
    thread.contextTokens = 0;
    const answer = new Set(lastAnswer(thread.messages).map(({ id }) => id));
    await this.deleteMessagesUseCase.execute(
      new DeleteMessagesCommand(thread.id, [...answer]),
    );
    thread.messages = thread.messages.filter(({ id }) => !answer.has(id));
  }
}

/**
 * The messages after the last user message. Results a stopped run stored
 * late for calls from before that message belong to the earlier answer.
 */
function lastAnswer(messages: Message[]): Message[] {
  const lastPrompt = messages.findLastIndex(
    (message) => message instanceof UserMessage,
  );
  if (lastPrompt === -1) return [];
  const earlierCalls = new Set(messages.slice(0, lastPrompt).flatMap(callIds));
  return messages
    .slice(lastPrompt + 1)
    .filter(
      (message) =>
        !(message instanceof ToolResultMessage) ||
        !message.content.every(({ toolId }) => earlierCalls.has(toolId)),
    );
}

function callIds(message: Message): string[] {
  return message.content.flatMap((content) =>
    content instanceof ToolUseMessageContent ? [content.id] : [],
  );
}
