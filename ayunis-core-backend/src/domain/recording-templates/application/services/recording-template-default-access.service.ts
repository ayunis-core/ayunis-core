import { Injectable } from '@nestjs/common';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { ContextService } from 'src/common/context/services/context.service';
import type { ResourceOwnerRef } from 'src/domain/ownership/application/models/resource-owner.model';
import { ResourceAccessService } from 'src/domain/ownership/application/services/resource-access.service';
import { RecordingTemplateDefaultOwnerNotFoundError } from 'src/domain/recording-templates/application/recording-templates.errors';
import { BUILT_IN_RECORDING_TEMPLATE_ID } from 'src/domain/recording-templates/domain/built-in-recording-template';
import {
  RecordingTemplateDefault,
  type RecordingTemplateDefaultOwner,
} from 'src/domain/recording-templates/domain/recording-template-default.entity';
import { AssertWorkspaceExecutionAccessUseCase } from 'src/domain/workspaces/application/use-cases/assert-workspace-execution-access/assert-workspace-execution-access.use-case';
import { AssertWorkspaceReadAccessUseCase } from 'src/domain/workspaces/application/use-cases/assert-workspace-read-access/assert-workspace-read-access.use-case';
import { AssertWorkspaceWriteAccessUseCase } from 'src/domain/workspaces/application/use-cases/assert-workspace-write-access/assert-workspace-write-access.use-case';
import { HasPermissionUseCase } from 'src/iam/permissions/application/use-cases/has-permission/has-permission.use-case';
import { Permission } from 'src/iam/permissions/domain/value-objects/permission.enum';
import { GetCollectiveOwnerAccessUseCase } from 'src/iam/teams/application/use-cases/get-collective-owner-access/get-collective-owner-access.use-case';

/**
 * An owner's default is read by whoever reads the owner's templates and set
 * by whoever manages them, with the same meeting permissions as the
 * templates themselves.
 */
@Injectable()
export class RecordingTemplateDefaultAccessService extends ResourceAccessService<RecordingTemplateDefault> {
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
        notFound: () => new RecordingTemplateDefaultOwnerNotFoundError(),
        // Defaults never change owner, so `requireMovable` is not used.
        ownerChangeNotAllowed: () =>
          new RecordingTemplateDefaultOwnerNotFoundError(),
        organizationOf: (templateDefault) => templateDefault.orgId,
      },
    );
  }

  ownerOf(templateDefault: RecordingTemplateDefault): ResourceOwnerRef {
    return templateDefault.owner;
  }

  requireOwnerRead(owner: RecordingTemplateDefaultOwner): Promise<void> {
    return this.requireRead(this.defaultOf(owner));
  }

  requireOwnerWrite(owner: RecordingTemplateDefaultOwner): Promise<void> {
    return this.requireWrite(this.defaultOf(owner));
  }

  /** Access depends on the owner alone, whether a default is stored or not. */
  private defaultOf(
    owner: RecordingTemplateDefaultOwner,
  ): RecordingTemplateDefault {
    const { orgId } = getRequiredUserContext(this.deps.context);
    return new RecordingTemplateDefault({
      orgId,
      owner,
      templateId: BUILT_IN_RECORDING_TEMPLATE_ID,
    });
  }
}
