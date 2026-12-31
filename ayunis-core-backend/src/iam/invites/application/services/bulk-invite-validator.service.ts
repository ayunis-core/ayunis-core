import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InvitesRepository } from 'src/iam/invites/application/ports/invites.repository.port';
import { CreateBulkInvitesCommand } from 'src/iam/invites/application/use-cases/create-bulk-invites/create-bulk-invites.command';
import {
  validateBulkInviteEmails,
  type BulkInviteValidationError,
} from 'src/iam/invites/domain/bulk-invite-validation';
import { FindUsersByEmailsQuery } from 'src/iam/users/application/use-cases/find-users-by-emails/find-users-by-emails.query';
import { FindUsersByEmailsUseCase } from 'src/iam/users/application/use-cases/find-users-by-emails/find-users-by-emails.use-case';

@Injectable()
export class BulkInviteValidatorService {
  constructor(
    private readonly invites: InvitesRepository,
    private readonly findUsersByEmails: FindUsersByEmailsUseCase,
    private readonly config: ConfigService,
  ) {}

  async validate(
    command: CreateBulkInvitesCommand,
  ): Promise<BulkInviteValidationError[]> {
    const emails = command.invites.map((invite) => invite.email);
    const uniqueEmails = [
      ...new Set(emails.map((email) => email.toLowerCase())),
    ];
    const invites = await this.invites.findByEmails(uniqueEmails);
    const users = await this.findUsersByEmails.execute(
      new FindUsersByEmailsQuery(uniqueEmails),
    );
    return validateBulkInviteEmails(emails, {
      blockedProviders:
        this.config.get<string[]>('auth.emailProviderBlacklist') ?? [],
      invitedEmails: invites.map((invite) => invite.email),
      userEmails: users.map((user) => user.email),
    });
  }
}
