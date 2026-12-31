import type { ErrorMetadata } from 'src/common/errors/base.error';
import {
  WorkspaceError,
  WorkspaceErrorCode,
} from 'src/domain/workspaces/domain/workspaces.errors';

export class WorkspaceNotFoundError extends WorkspaceError {
  constructor(workspaceId: string, metadata?: ErrorMetadata) {
    super(
      `Workspace with ID '${workspaceId}' not found`,
      WorkspaceErrorCode.WORKSPACE_NOT_FOUND,
      404,
      { workspaceId, ...metadata },
    );
  }
}

export class WorkspaceMemberNotFoundError extends WorkspaceError {
  constructor(workspaceId: string, userId: string, metadata?: ErrorMetadata) {
    super(
      `User '${userId}' is not a member of workspace '${workspaceId}'`,
      WorkspaceErrorCode.WORKSPACE_MEMBER_NOT_FOUND,
      404,
      { workspaceId, userId, ...metadata },
    );
  }
}

/** Unknown users and users of another organization are indistinguishable. */
export class WorkspaceMemberNotInOrgError extends WorkspaceError {
  constructor(userIds: string[], metadata?: ErrorMetadata) {
    super(
      'Only users of the same organization can be added to a workspace',
      WorkspaceErrorCode.WORKSPACE_MEMBER_NOT_IN_ORG,
      400,
      { userIds, ...metadata },
    );
  }
}

export class UnexpectedWorkspaceError extends WorkspaceError {
  constructor(error: Error, metadata?: ErrorMetadata) {
    super(
      'Unexpected workspace error',
      WorkspaceErrorCode.UNEXPECTED_WORKSPACE_ERROR,
      500,
      metadata,
    );
    this.cause = error;
  }
}
