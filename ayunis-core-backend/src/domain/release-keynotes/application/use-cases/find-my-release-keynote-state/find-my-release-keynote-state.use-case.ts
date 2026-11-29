import { Injectable, Logger } from '@nestjs/common';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { ContextService } from 'src/common/context/services/context.service';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import type { ReleaseKeynoteState } from 'src/domain/release-keynotes/application/models/release-keynote-state';
import { ReleaseKeynoteViewsRepository } from 'src/domain/release-keynotes/application/ports/release-keynote-views.repository';
import { UnexpectedReleaseKeynoteError } from 'src/domain/release-keynotes/application/release-keynotes.errors';

@Injectable()
export class FindMyReleaseKeynoteStateUseCase {
  private readonly logger = new Logger(FindMyReleaseKeynoteStateUseCase.name);

  constructor(
    private readonly releaseKeynoteViewsRepository: ReleaseKeynoteViewsRepository,
    private readonly contextService: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedReleaseKeynoteError)
  async execute(): Promise<ReleaseKeynoteState> {
    this.logger.log('Finding the release keynote state of the user');
    const { userId } = getRequiredUserContext(this.contextService);
    return this.releaseKeynoteViewsRepository.findStateForUser(userId);
  }
}
