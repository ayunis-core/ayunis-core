import type { UUID } from 'crypto';
import type { NotifyUsersSubject } from 'src/domain/notifications/application/use-cases/notify-users/notify-users.command';

/**
 * A notification for one user. The recipient is part of the command:
 * notifications are posted by the system or a colleague, not the recipient.
 */
export class NotifyUserCommand {
  readonly userId: UUID;
  readonly orgId: UUID;
  readonly subject: NotifyUsersSubject;
  readonly headline: string;
  readonly subheadline: string | null;
  readonly body: string;

  constructor(params: {
    userId: UUID;
    orgId: UUID;
    subject: NotifyUsersSubject;
    headline: string;
    subheadline?: string | null;
    body: string;
  }) {
    this.userId = params.userId;
    this.orgId = params.orgId;
    this.subject = params.subject;
    this.headline = params.headline;
    this.subheadline = params.subheadline ?? null;
    this.body = params.body;
  }
}
