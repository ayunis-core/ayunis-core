import type { UUID } from 'crypto';

/** A user's notifications about one team and the skills it owns. */
export class DeleteTeamNotificationsCommand {
  readonly userId: UUID;
  readonly teamId: UUID;

  constructor(params: { userId: UUID; teamId: UUID }) {
    this.userId = params.userId;
    this.teamId = params.teamId;
  }
}
