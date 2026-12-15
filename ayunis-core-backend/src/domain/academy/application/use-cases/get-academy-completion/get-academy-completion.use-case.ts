import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { AcademyCompletionRepository } from 'src/domain/academy/application/ports/academy-completion.repository.port';
import { UnexpectedAcademyError } from 'src/domain/academy/application/academy.errors';
import type { AcademyCompletionView } from 'src/domain/academy/domain/academy-completion-view';
import { toAcademyCompletionView } from 'src/domain/academy/application/util/academy-completion-view.util';
import { GetAcademyCompletionQuery } from './get-academy-completion.query';

/**
 * Whether — and when — a user completed the KI-Schulung nach EU AI Act, in the
 * Academy or in a recorded external training, with the validity period already
 * applied. This is the academy's read surface for consumers that gate on the
 * training; they never see the validity period itself.
 */
@Injectable()
export class GetAcademyCompletionUseCase {
  private readonly logger = new Logger(GetAcademyCompletionUseCase.name);

  constructor(
    private readonly completionRepository: AcademyCompletionRepository,
  ) {}

  @HandleUnexpectedErrors(UnexpectedAcademyError)
  async execute(
    query: GetAcademyCompletionQuery,
  ): Promise<AcademyCompletionView> {
    this.logger.debug({ userId: query.userId }, 'Getting academy completion');

    // Runs on every gated request: one round trip for both records.
    return toAcademyCompletionView(
      await this.completionRepository.findTrainingDatesByUser(query.userId),
    );
  }
}
