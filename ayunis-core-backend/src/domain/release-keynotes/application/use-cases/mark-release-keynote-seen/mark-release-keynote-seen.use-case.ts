import { Injectable, Logger } from '@nestjs/common';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { ContextService } from 'src/common/context/services/context.service';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { ReleaseKeynoteViewsRepository } from 'src/domain/release-keynotes/application/ports/release-keynote-views.repository';
import { UnexpectedReleaseKeynoteError } from 'src/domain/release-keynotes/application/release-keynotes.errors';
import { MarkReleaseKeynoteSeenCommand } from './mark-release-keynote-seen.command';

@Injectable()
export class MarkReleaseKeynoteSeenUseCase {
  private readonly logger = new Logger(MarkReleaseKeynoteSeenUseCase.name);

  constructor(
    private readonly releaseKeynoteViewsRepository: ReleaseKeynoteViewsRepository,
    private readonly contextService: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedReleaseKeynoteError)
  async execute(command: MarkReleaseKeynoteSeenCommand): Promise<void> {
    this.logger.log(
      { keynoteKey: command.keynoteKey },
      'Marking release keynote seen',
    );
    const { userId } = getRequiredUserContext(this.contextService);
    await this.releaseKeynoteViewsRepository.markSeen(
      userId,
      command.keynoteKey,
    );
  }
}
