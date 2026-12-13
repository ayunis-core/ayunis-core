import { Injectable, Logger } from '@nestjs/common';
import { ContextService } from 'src/common/context/services/context.service';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { ThreadsRepository } from 'src/domain/threads/application/ports/threads.repository.port';
import { UnexpecteThreadError } from 'src/domain/threads/application/threads.errors';

/** Whether the user has started any chat, on any surface. */
@Injectable()
export class HasThreadsUseCase {
  private readonly logger = new Logger(HasThreadsUseCase.name);

  constructor(
    private readonly threadsRepository: ThreadsRepository,
    private readonly contextService: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpecteThreadError)
  async execute(): Promise<boolean> {
    const { userId } = getRequiredUserContext(this.contextService);
    this.logger.log({ userId }, 'execute');
    return this.threadsRepository.existsByUserId(userId);
  }
}
