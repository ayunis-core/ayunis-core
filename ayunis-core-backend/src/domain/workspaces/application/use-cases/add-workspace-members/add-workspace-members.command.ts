import type { UUID } from 'crypto';
import type { UserRole } from 'src/common/context/role.object';

export class AddWorkspaceMembersCommand {
  readonly workspaceId: UUID;
  readonly userIds: UUID[];
  readonly role: UserRole;

  constructor(params: { workspaceId: UUID; userIds: UUID[]; role: UserRole }) {
    this.workspaceId = params.workspaceId;
    this.userIds = params.userIds;
    this.role = params.role;
  }
}
