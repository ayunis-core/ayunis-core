import { Injectable } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { InvitesRepository } from 'src/iam/invites/application/ports/invites.repository.port';
import { UnexpectedInviteError } from 'src/iam/invites/application/invites.errors';
import { InviteAlreadyAcceptedError } from 'src/iam/invites/domain/invite.errors';
import { AcceptPendingInviteCommand } from 'src/iam/invites/application/use-cases/accept-pending-invite/accept-pending-invite.command';

@Injectable()
export class AcceptPendingInviteUseCase {
  constructor(private readonly invites: InvitesRepository) {}

  @HandleUnexpectedErrors(UnexpectedInviteError)
  async execute(command: AcceptPendingInviteCommand): Promise<void> {
    if (!(await this.invites.accept(command.inviteId))) {
      throw new InviteAlreadyAcceptedError({ inviteId: command.inviteId });
    }
  }
}
