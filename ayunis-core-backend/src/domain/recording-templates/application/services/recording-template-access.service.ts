import { Injectable } from '@nestjs/common';
import { ContextService } from 'src/common/context/services/context.service';
import type { ResourceOwnerRef } from 'src/domain/ownership/application/models/resource-owner.model';
import { ResourceAccessService } from 'src/domain/ownership/application/services/resource-access.service';
import { RecordingTemplateNotFoundError } from 'src/domain/recording-templates/application/recording-templates.errors';
import { OrgRecordingTemplate } from 'src/domain/recording-templates/domain/org-recording-template.entity';
import { PersonalRecordingTemplate } from 'src/domain/recording-templates/domain/personal-recording-template.entity';
import type { RecordingTemplate } from 'src/domain/recording-templates/domain/recording-template';
import { TeamRecordingTemplate } from 'src/domain/recording-templates/domain/team-recording-template.entity';
import { WorkspaceRecordingTemplate } from 'src/domain/recording-templates/domain/workspace-recording-template.entity';
import { AssertWorkspaceExecutionAccessUseCase } from 'src/domain/workspaces/application/use-cases/assert-workspace-execution-access/assert-workspace-execution-access.use-case';
import { AssertWorkspaceReadAccessUseCase } from 'src/domain/workspaces/application/use-cases/assert-workspace-read-access/assert-workspace-read-access.use-case';
import { AssertWorkspaceWriteAccessUseCase } from 'src/domain/workspaces/application/use-cases/assert-workspace-write-access/assert-workspace-write-access.use-case';
import { HasPermissionUseCase } from 'src/iam/permissions/application/use-cases/has-permission/has-permission.use-case';
import { Permission } from 'src/iam/permissions/domain/value-objects/permission.enum';
import type {
  CollectiveOwner,
  CollectiveOwnerPermissions,
} from 'src/iam/teams/application/models/collective-owner.model';
import { GetCollectiveOwnerAccessQuery } from 'src/iam/teams/application/use-cases/get-collective-owner-access/get-collective-owner-access.query';
import { GetCollectiveOwnerAccessUseCase } from 'src/iam/teams/application/use-cases/get-collective-owner-access/get-collective-owner-access.use-case';

const RECORDING_TEMPLATE_PERMISSIONS: CollectiveOwnerPermissions = {
  manage: Permission.MANAGE_RECORDINGS,
  team: Permission.MANAGE_TEAM_RECORDINGS,
  org: Permission.MANAGE_ORG_RECORDINGS,
};

/**
 * Who may read and manage a template, decided by its owner with the meeting
 * permissions. Every managing route also requires `manage_recordings` itself,
 * so workspace templates take it on top of the workspace's write access.
 */
@Injectable()
export class RecordingTemplateAccessService extends ResourceAccessService<RecordingTemplate> {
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
        permissions: RECORDING_TEMPLATE_PERMISSIONS,
        notFound: (id) => new RecordingTemplateNotFoundError(id),
        // Templates never change owner, so `requireMovable` is not used.
        ownerChangeNotAllowed: (id) => new RecordingTemplateNotFoundError(id),
        organizationOf: (template) => template.orgId,
      },
    );
  }

  /** Whether the user may manage the templates of a team or the organization. */
  async canManageCollective(owner: CollectiveOwner): Promise<boolean> {
    const access = await this.deps.getCollectiveOwnerAccess.execute(
      new GetCollectiveOwnerAccessQuery(owner, RECORDING_TEMPLATE_PERMISSIONS),
    );
    return access.canManage;
  }

  ownerOf(template: RecordingTemplate): ResourceOwnerRef {
    if (template instanceof PersonalRecordingTemplate) {
      return { type: 'personal', userId: template.userId };
    }
    if (template instanceof WorkspaceRecordingTemplate) {
      return { type: 'workspace', workspaceId: template.workspaceId };
    }
    if (template instanceof TeamRecordingTemplate) {
      return { type: 'team', teamId: template.teamId };
    }
    if (template instanceof OrgRecordingTemplate) {
      return { type: 'org', orgId: template.orgId };
    }
    throw new RecordingTemplateNotFoundError(
      (template as RecordingTemplate).id,
    );
  }
}
