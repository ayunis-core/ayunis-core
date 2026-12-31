import { forwardRef, Inject, Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { ContextService } from 'src/common/context/services/context.service';
import type { ResourceOwnerRef } from 'src/domain/ownership/domain/resource-owner';
import { ResourceAccessService } from 'src/domain/ownership/application/services/resource-access.service';
import {
  SkillNotFoundError,
  SkillOwnerChangeNotAllowedError,
} from 'src/domain/skills/application/skills.errors';
import { AbstractSkill } from 'src/domain/skills/domain/abstract-skill.entity';
import type { Skill, TransferableSkill } from 'src/domain/skills/domain/skill';
import { AssertWorkspaceExecutionAccessUseCase } from 'src/domain/workspaces/application/use-cases/assert-workspace-execution-access/assert-workspace-execution-access.use-case';
import { AssertWorkspaceReadAccessUseCase } from 'src/domain/workspaces/application/use-cases/assert-workspace-read-access/assert-workspace-read-access.use-case';
import { AssertWorkspaceWriteAccessUseCase } from 'src/domain/workspaces/application/use-cases/assert-workspace-write-access/assert-workspace-write-access.use-case';
import { HasPermissionUseCase } from 'src/iam/permissions/application/use-cases/has-permission/has-permission.use-case';
import { Permission } from 'src/iam/permissions/domain/value-objects/permission.enum';
import { GetCollectiveOwnerAccessUseCase } from 'src/iam/teams/application/use-cases/get-collective-owner-access/get-collective-owner-access.use-case';

/**
 * Writing takes the permission of the owner: `manage_skills` for personal
 * skills, the team or org permissions for collective skills, and
 * `manage_workspace` in the workspace for workspace skills. The skill routes
 * therefore do not gate on `manage_skills` themselves.
 */
@Injectable()
export class SkillAuthorizationService extends ResourceAccessService<
  Skill,
  TransferableSkill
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
          manage: Permission.MANAGE_SKILLS,
          team: Permission.MANAGE_TEAM_SKILLS,
          org: Permission.MANAGE_ORG_SKILLS,
        },
        notFound: (id) => new SkillNotFoundError(id),
        ownerChangeNotAllowed: (id) => new SkillOwnerChangeNotAllowedError(id),
      },
    );
  }

  ownerOf(skill: Skill): ResourceOwnerRef {
    // A plain copy has lost its class and with it its owner: deny access.
    if (!(skill instanceof AbstractSkill)) {
      throw new SkillNotFoundError((skill as Skill).id);
    }
    return skill.owner;
  }

  /**
   * Rewriting a draft in a workspace's skill editor takes `manage_workspace`
   * there; every other editor takes `manage_skills`.
   */
  async requireTextImprovement(workspaceId?: UUID): Promise<void> {
    const user = getRequiredUserContext(this.deps.context);
    if (workspaceId) {
      await this.deps.workspaceWrite.execute({ workspaceId });
      return;
    }
    await this.requireManagePermission(user);
  }
}
