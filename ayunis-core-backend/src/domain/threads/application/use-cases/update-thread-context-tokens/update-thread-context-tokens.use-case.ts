import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { ThreadsRepository } from 'src/domain/threads/application/ports/threads.repository.port';
import { UnexpecteThreadError } from 'src/domain/threads/application/threads.errors';
import { UpdateThreadContextTokensCommand } from './update-thread-context-tokens.command';

/**
 * Replaces the thread's measured context size with the latest measurement.
 * Not scoped to a user: the run that measured it already holds the thread.
 */
@Injectable()
export class UpdateThreadContextTokensUseCase {
  private readonly logger = new Logger(UpdateThreadContextTokensUseCase.name);

  constructor(private readonly threadsRepository: ThreadsRepository) {}

  @HandleUnexpectedErrors(UnexpecteThreadError)
  async execute(command: UpdateThreadContextTokensCommand): Promise<void> {
    this.logger.log(
      { threadId: command.threadId, contextTokens: command.contextTokens },
      'updateContextTokens',
    );
    await this.threadsRepository.updateContextTokens({
      threadId: command.threadId,
      contextTokens: command.contextTokens,
    });
  }
}
