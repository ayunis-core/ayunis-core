import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { ThreadCompactionsRepository } from 'src/domain/threads/application/ports/thread-compactions.repository.port';
import { ThreadsRepository } from 'src/domain/threads/application/ports/threads.repository.port';
import { UnexpecteThreadError } from 'src/domain/threads/application/threads.errors';
import { ThreadsConstants } from 'src/domain/threads/domain/threads.constants';
import { InvalidateHistoryFromMessageCommand } from './invalidate-history-from-message.command';

/**
 * A message's content changes: drops what runs derived from the history it
 * belongs to. The compactions that summarize it go, so later runs send the
 * message itself (an older compaction whose cut comes before it takes over),
 * and the measured context size is cleared, so the next run estimates the
 * history as it now is. Not scoped to a user: the caller already holds the
 * thread.
 */
@Injectable()
export class InvalidateHistoryFromMessageUseCase {
  private readonly logger = new Logger(
    InvalidateHistoryFromMessageUseCase.name,
  );

  constructor(
    private readonly threadCompactionsRepository: ThreadCompactionsRepository,
    private readonly threadsRepository: ThreadsRepository,
  ) {}

  @HandleUnexpectedErrors(UnexpecteThreadError)
  async execute(command: InvalidateHistoryFromMessageCommand): Promise<void> {
    this.logger.log(
      { threadId: command.threadId, messageId: command.messageId },
      'invalidateHistoryFromMessage',
    );
    await this.threadCompactionsRepository.deleteCoveringMessage(
      command.threadId,
      command.messageId,
    );
    await this.threadsRepository.updateContextTokens({
      threadId: command.threadId,
      contextTokens: ThreadsConstants.CONTEXT_NOT_MEASURED,
    });
  }
}
