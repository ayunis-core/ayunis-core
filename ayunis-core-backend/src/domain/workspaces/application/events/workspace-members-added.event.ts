import type { UUID } from 'crypto';

/**
 * Emitted after users were added to a workspace, with only those who were not
 * members yet. Carries the workspace name, so listeners need not read the
 * workspace back.
 */
export class WorkspaceMembersAddedEvent {
  static readonly EVENT_NAME = 'workspace.members-added';

  constructor(
    public readonly workspaceId: UUID,
    public readonly workspaceName: string,
    public readonly orgId: UUID,
    public readonly addedByUserId: UUID,
    public readonly userIds: UUID[],
  ) {}
}
