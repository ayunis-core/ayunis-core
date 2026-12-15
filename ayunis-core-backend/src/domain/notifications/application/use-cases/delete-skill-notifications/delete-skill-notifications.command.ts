import type { UUID } from 'crypto';

/** The given users' notifications about one skill. */
export class DeleteSkillNotificationsCommand {
  readonly skillId: UUID;
  readonly userIds: UUID[];

  constructor(params: { skillId: UUID; userIds: UUID[] }) {
    this.skillId = params.skillId;
    this.userIds = params.userIds;
  }
}
