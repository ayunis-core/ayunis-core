import { Injectable } from '@nestjs/common';
import { DeleteMessagesUseCase } from 'src/domain/messages/application/use-cases/delete-messages/delete-messages.use-case';
import { DeleteMessagesCommand } from 'src/domain/messages/application/use-cases/delete-messages/delete-messages.command';
import type { Thread } from 'src/domain/threads/domain/thread.entity';
import { ThreadsConstants } from 'src/domain/threads/domain/threads.constants';
import { UpdateThreadContextTokensUseCase } from 'src/domain/threads/application/use-cases/update-thread-context-tokens/update-thread-context-tokens.use-case';
import { UpdateThreadContextTokensCommand } from 'src/domain/threads/application/use-cases/update-thread-context-tokens/update-thread-context-tokens.command';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import { TokenPricing } from 'src/iam/quotas/application/models/call-pricing.model';
import { AdmitPaidCallCommand } from 'src/iam/quotas/application/use-cases/admit-paid-call/admit-paid-call.command';
import { AdmitPaidCallUseCase } from 'src/iam/quotas/application/use-cases/admit-paid-call/admit-paid-call.use-case';
import { RunInvalidInputError } from 'src/domain/runs/domain/runs.errors';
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
    if (thread.lastAnswer().length === 0) {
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
        contextTokens: ThreadsConstants.CONTEXT_NOT_MEASURED,
      }),
    );
    await this.deleteMessagesUseCase.execute(
      new DeleteMessagesCommand(
        thread.id,
        thread.lastAnswer().map(({ id }) => id),
      ),
    );
    thread.removeLastAnswer();
  }
}
