import { Injectable } from '@nestjs/common';
import { ContextService } from 'src/common/context/services/context.service';
import type { ResourceOwnerRef } from 'src/domain/ownership/domain/resource-owner';
import { ResourceAccessService } from 'src/domain/ownership/application/services/resource-access.service';
import {
  RecordingNotFoundError,
  RecordingOwnerChangeNotAllowedError,
} from 'src/domain/recordings/application/recordings.errors';
import { AbstractRecording } from 'src/domain/recordings/domain/abstract-recording.entity';
import type {
  Recording,
  TransferableRecording,
} from 'src/domain/recordings/domain/recording';
import { AssertWorkspaceExecutionAccessUseCase } from 'src/domain/workspaces/application/use-cases/assert-workspace-execution-access/assert-workspace-execution-access.use-case';
import { AssertWorkspaceReadAccessUseCase } from 'src/domain/workspaces/application/use-cases/assert-workspace-read-access/assert-workspace-read-access.use-case';
import { AssertWorkspaceWriteAccessUseCase } from 'src/domain/workspaces/application/use-cases/assert-workspace-write-access/assert-workspace-write-access.use-case';
import { HasPermissionUseCase } from 'src/iam/permissions/application/use-cases/has-permission/has-permission.use-case';
import { Permission } from 'src/iam/permissions/domain/value-objects/permission.enum';
import { GetCollectiveOwnerAccessUseCase } from 'src/iam/teams/application/use-cases/get-collective-owner-access/get-collective-owner-access.use-case';

/**
 * Who may read and manage a recording, decided by its owner. Every managing
 * route also requires `manage_recordings` itself, so workspace recordings take
 * it on top of the workspace's write access.
 */
@Injectable()
export class RecordingAccessService extends ResourceAccessService<
  Recording,
  TransferableRecording
> {
  constructor(
    context: ContextService,
    getCollectiveOwnerAccess: GetCollectiveOwnerAccessUseCase,
    hasPermission: HasPermissionUseCase,
    workspaceRead: AssertWorkspaceReadAccessUseCase,
    workspaceWrite: AssertWorkspaceWriteAccessUseCase,
    workspaceExecution: AssertWorkspaceExecutionAccessUseCase,
  ) {
    super(
      {
        context,
        hasPermission,
        getCollectiveOwnerAccess,
        workspaceRead,
        workspaceWrite,
        workspaceExecution,
      },
      {
        permissions: {
          manage: Permission.MANAGE_RECORDINGS,
          team: Permission.MANAGE_TEAM_RECORDINGS,
          org: Permission.MANAGE_ORG_RECORDINGS,
        },
        notFound: (id) => new RecordingNotFoundError(id),
        ownerChangeNotAllowed: (id) =>
          new RecordingOwnerChangeNotAllowedError(id),
        organizationOf: (recording) => recording.orgId,
      },
    );
  }

  ownerOf(recording: Recording): ResourceOwnerRef {
    // A plain copy has lost its class and with it its owner: deny access.
    if (!(recording instanceof AbstractRecording)) {
      throw new RecordingNotFoundError((recording as Recording).id);
    }
    return recording.owner;
  }
}
