import type { UUID } from 'crypto';
import type { NotificationSubject } from 'src/domain/notifications/domain/notification-subject.enum';

/** What every recipient's notification links to. */
export type NotifyUsersSubject = {
  kind: NotificationSubject.WORKSPACE;
  workspaceId: UUID;
};

/** The same notification for every recipient, all of the given organization. */
export class NotifyUsersCommand {
  readonly userIds: UUID[];
  readonly orgId: UUID;
  readonly subject: NotifyUsersSubject;
  readonly headline: string;
  readonly subheadline: string | null;
  readonly body: string;

  constructor(params: {
    userIds: UUID[];
    orgId: UUID;
    subject: NotifyUsersSubject;
    headline: string;
    subheadline?: string | null;
    body: string;
  }) {
    this.userIds = params.userIds;
    this.orgId = params.orgId;
    this.subject = params.subject;
    this.headline = params.headline;
    this.subheadline = params.subheadline ?? null;
    this.body = params.body;
  }
}
