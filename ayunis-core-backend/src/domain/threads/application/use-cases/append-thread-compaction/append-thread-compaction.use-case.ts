import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { ThreadCompactionsRepository } from 'src/domain/threads/application/ports/thread-compactions.repository.port';
import {
  CompactionCutNotInThreadError,
  UnexpecteThreadError,
} from 'src/domain/threads/application/threads.errors';
import { ThreadCompaction } from 'src/domain/threads/domain/thread-compaction.entity';
import { AppendThreadCompactionCommand } from './append-thread-compaction.command';

/**
 * Stores a summary of the thread's history up to the cut message as the
 * thread's newest compaction. Not scoped to a user: the run that compacted
 * the thread already holds it.
 */
@Injectable()
export class AppendThreadCompactionUseCase {
  private readonly logger = new Logger(AppendThreadCompactionUseCase.name);

  constructor(
    private readonly threadCompactionsRepository: ThreadCompactionsRepository,
  ) {}

  @HandleUnexpectedErrors(UnexpecteThreadError)
  async execute(command: AppendThreadCompactionCommand): Promise<void> {
    this.logger.log(
      {
        threadId: command.threadId,
        lastCompactedMessageId: command.lastCompactedMessageId,
      },
      'appendThreadCompaction',
    );
    const appended = await this.threadCompactionsRepository.append(
      new ThreadCompaction({
        threadId: command.threadId,
        summary: command.summary,
        lastCompactedMessageId: command.lastCompactedMessageId,
      }),
    );
    if (!appended) {
      throw new CompactionCutNotInThreadError(
        command.threadId,
        command.lastCompactedMessageId,
      );
    }
  }
}
