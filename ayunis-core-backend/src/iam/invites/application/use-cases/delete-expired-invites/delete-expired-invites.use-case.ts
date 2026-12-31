import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { InvitesRepository } from 'src/iam/invites/application/ports/invites.repository.port';
import { UnexpectedInviteError } from 'src/iam/invites/application/invites.errors';

/**
 * Committed in the deletion concept (Löschkonzept). Expired invites stay
 * resendable until then.
 */
const RETENTION_AFTER_EXPIRY_DAYS = 30;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

@Injectable()
export class DeleteExpiredInvitesUseCase {
  private readonly logger = new Logger(DeleteExpiredInvitesUseCase.name);

  constructor(private readonly invitesRepository: InvitesRepository) {}

  @HandleUnexpectedErrors(UnexpectedInviteError)
  async execute(): Promise<number> {
    const cutoff = new Date(
      Date.now() - RETENTION_AFTER_EXPIRY_DAYS * MS_PER_DAY,
    );
    this.logger.log({ cutoff }, 'Deleting invites expired before cutoff');
    return this.invitesRepository.deletePendingExpiredBefore(cutoff);
  }
}
