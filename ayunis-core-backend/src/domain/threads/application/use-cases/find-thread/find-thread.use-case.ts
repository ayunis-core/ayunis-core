import { Injectable, Logger } from '@nestjs/common';
import { Thread } from 'src/domain/threads/domain/thread.entity';
import { ThreadsRepository } from 'src/domain/threads/application/ports/threads.repository.port';
import { ThreadCompactionsRepository } from 'src/domain/threads/application/ports/thread-compactions.repository.port';
import { FindThreadQuery } from './find-thread.query';
import {
  ThreadNotFoundError,
  UnexpecteThreadError,
} from 'src/domain/threads/application/threads.errors';
import { ContextService } from 'src/common/context/services/context.service';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { getRequiredUserContext } from 'src/common/context/required-context';

export interface FindThreadResult {
  thread: Thread;
}

@Injectable()
export class FindThreadUseCase {
  private readonly logger = new Logger(FindThreadUseCase.name);

  constructor(
    private readonly threadsRepository: ThreadsRepository,
    private readonly threadCompactionsRepository: ThreadCompactionsRepository,
    private readonly contextService: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpecteThreadError)
  async execute(query: FindThreadQuery): Promise<FindThreadResult> {
    this.logger.log({ threadId: query.id }, 'findOne');
    const { userId } = getRequiredUserContext(this.contextService);
    const thread = await this.threadsRepository.findOne(query.id, userId);
    if (!thread) {
      throw new ThreadNotFoundError(query.id, userId);
    }
    const compaction =
      await this.threadCompactionsRepository.findLatestByThreadId(thread.id);
    return { thread: thread.withCompaction(compaction) };
  }
}
