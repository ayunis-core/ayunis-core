import { Injectable, Logger } from '@nestjs/common';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { ContextService } from 'src/common/context/services/context.service';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { ThreadsRepository } from 'src/domain/threads/application/ports/threads.repository.port';
import {
  ThreadHasOtherEnvironmentError,
  ThreadNotFoundError,
  UnexpecteThreadError,
} from 'src/domain/threads/application/threads.errors';
import { AttachEnvironmentToThreadCommand } from './attach-environment-to-thread.command';

/**
 * Attaches a remote environment to the user's chat. Whether the user may use
 * the environment is the caller's decision. Attaching the environment the
 * chat already uses succeeds; another one throws
 * `ThreadHasOtherEnvironmentError`.
 */
@Injectable()
export class AttachEnvironmentToThreadUseCase {
  private readonly logger = new Logger(AttachEnvironmentToThreadUseCase.name);

  constructor(
    private readonly threadsRepository: ThreadsRepository,
    private readonly contextService: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpecteThreadError)
  async execute(command: AttachEnvironmentToThreadCommand): Promise<void> {
    this.logger.log(
      { threadId: command.threadId, environmentId: command.environmentId },
      'execute',
    );
    const { userId } = getRequiredUserContext(this.contextService);
    const result = await this.threadsRepository.attachEnvironment({
      threadId: command.threadId,
      userId,
      environmentId: command.environmentId,
    });
    if (result === 'not_found') {
      throw new ThreadNotFoundError(command.threadId, userId);
    }
    if (result === 'other_attached') {
      throw new ThreadHasOtherEnvironmentError(command.threadId);
    }
  }
}
