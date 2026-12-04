import { forwardRef, Inject, Injectable } from '@nestjs/common';
import { ContextService } from 'src/common/context/services/context.service';
import {
  KnowledgeBaseNotFoundError,
  KnowledgeBaseOwnerChangeNotAllowedError,
} from 'src/domain/knowledge-bases/application/knowledge-bases.errors';
import type {
  KnowledgeBase,
  NonWorkspaceKnowledgeBase,
} from 'src/domain/knowledge-bases/domain/knowledge-base';
import { OrgKnowledgeBase } from 'src/domain/knowledge-bases/domain/org-knowledge-base.entity';
import { PersonalKnowledgeBase } from 'src/domain/knowledge-bases/domain/personal-knowledge-base.entity';
import { TeamKnowledgeBase } from 'src/domain/knowledge-bases/domain/team-knowledge-base.entity';
import { WorkspaceKnowledgeBase } from 'src/domain/knowledge-bases/domain/workspace-knowledge-base.entity';
import type { ResourceOwnerRef } from 'src/domain/ownership/application/models/resource-owner';
import { ResourceAccessService } from 'src/domain/ownership/application/services/resource-access.service';
import { AssertWorkspaceExecutionAccessUseCase } from 'src/domain/workspaces/application/use-cases/assert-workspace-execution-access/assert-workspace-execution-access.use-case';
import { AssertWorkspaceReadAccessUseCase } from 'src/domain/workspaces/application/use-cases/assert-workspace-read-access/assert-workspace-read-access.use-case';
import { AssertWorkspaceWriteAccessUseCase } from 'src/domain/workspaces/application/use-cases/assert-workspace-write-access/assert-workspace-write-access.use-case';
import { HasPermissionUseCase } from 'src/iam/permissions/application/use-cases/has-permission/has-permission.use-case';
import { Permission } from 'src/iam/permissions/domain/value-objects/permission.enum';
import { GetCollectiveOwnerAccessUseCase } from 'src/iam/teams/application/use-cases/get-collective-owner-access/get-collective-owner-access.use-case';

/**
 * Writing takes the permission of the owner: `manage_knowledge_bases` for
 * personal knowledge bases, the team or org permissions for collective ones,
 * and `manage_workspace` in the workspace for workspace knowledge bases. The
 * knowledge-base routes therefore do not gate on `manage_knowledge_bases`
 * themselves.
 */
@Injectable()
export class KnowledgeBaseAccessService extends ResourceAccessService<
  KnowledgeBase,
  NonWorkspaceKnowledgeBase
> {
  constructor(
    @Inject(forwardRef(() => AssertWorkspaceReadAccessUseCase))
    workspaceRead: AssertWorkspaceReadAccessUseCase,
    @Inject(forwardRef(() => AssertWorkspaceWriteAccessUseCase))
    workspaceWrite: AssertWorkspaceWriteAccessUseCase,
    @Inject(forwardRef(() => AssertWorkspaceExecutionAccessUseCase))
    workspaceExecution: AssertWorkspaceExecutionAccessUseCase,
    context: ContextService,
    getCollectiveOwnerAccess: GetCollectiveOwnerAccessUseCase,
    hasPermission: HasPermissionUseCase,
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
          manage: Permission.MANAGE_KNOWLEDGE_BASES,
          team: Permission.SHARE_KNOWLEDGE_BASES_WITH_TEAMS,
          org: Permission.SHARE_KNOWLEDGE_BASES_WITH_ORG,
        },
        notFound: (id) => new KnowledgeBaseNotFoundError(id),
        ownerChangeNotAllowed: (id) =>
          new KnowledgeBaseOwnerChangeNotAllowedError(id),
        organizationOf: (knowledgeBase) => knowledgeBase.orgId,
      },
    );
  }

  ownerOf(knowledgeBase: KnowledgeBase): ResourceOwnerRef {
    if (knowledgeBase instanceof PersonalKnowledgeBase) {
      return { type: 'personal', userId: knowledgeBase.userId };
    }
    if (knowledgeBase instanceof WorkspaceKnowledgeBase) {
      return { type: 'workspace', workspaceId: knowledgeBase.workspaceId };
    }
    if (knowledgeBase instanceof TeamKnowledgeBase) {
      return { type: 'team', teamId: knowledgeBase.teamId };
    }
    if (knowledgeBase instanceof OrgKnowledgeBase) {
      return { type: 'org', orgId: knowledgeBase.orgId };
    }
    throw new KnowledgeBaseNotFoundError((knowledgeBase as KnowledgeBase).id);
  }
}
