import { Injectable, Logger } from '@nestjs/common';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { ContextService } from 'src/common/context/services/context.service';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { ReleaseNotesRepository } from 'src/domain/release-notes/application/ports/release-notes.repository';
import { UnexpectedReleaseNoteError } from 'src/domain/release-notes/application/release-notes.errors';
import { MarkReleaseNoteInstantOpenedCommand } from './mark-release-note-instant-opened.command';

/** The note stays unread: only opening it from the chat or the list reads it. */
@Injectable()
export class MarkReleaseNoteInstantOpenedUseCase {
  private readonly logger = new Logger(
    MarkReleaseNoteInstantOpenedUseCase.name,
  );

  constructor(
    private readonly releaseNotesRepository: ReleaseNotesRepository,
    private readonly contextService: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedReleaseNoteError)
  async execute(command: MarkReleaseNoteInstantOpenedCommand): Promise<void> {
    this.logger.log(
      { releaseNoteId: command.id },
      'Marking release note opened right away',
    );
    const { userId } = getRequiredUserContext(this.contextService);
    await this.releaseNotesRepository.markInstantOpened(userId, command.id);
  }
}
