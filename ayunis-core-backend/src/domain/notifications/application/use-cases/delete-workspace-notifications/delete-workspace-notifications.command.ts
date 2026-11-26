import type { UUID } from 'crypto';

/** A user's notifications about one workspace. */
export class DeleteWorkspaceNotificationsCommand {
  readonly userId: UUID;
  readonly workspaceId: UUID;

  constructor(params: { userId: UUID; workspaceId: UUID }) {
    this.userId = params.userId;
    this.workspaceId = params.workspaceId;
  }
}
