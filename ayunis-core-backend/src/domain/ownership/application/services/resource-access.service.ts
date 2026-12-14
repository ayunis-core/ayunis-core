import type { UUID } from 'crypto';
import {
  getRequiredUserContext,
  type UserContext,
} from 'src/common/context/required-context';
import type { ContextService } from 'src/common/context/services/context.service';
import type { ApplicationError } from 'src/common/errors/base.error';
import { UnauthorizedAccessError } from 'src/common/errors/unauthorized-access.error';
import type { ResourceOwnerRef } from 'src/domain/ownership/application/models/resource-owner.model';
import type { AssertWorkspaceExecutionAccessUseCase } from 'src/domain/workspaces/application/use-cases/assert-workspace-execution-access/assert-workspace-execution-access.use-case';
import type { AssertWorkspaceReadAccessUseCase } from 'src/domain/workspaces/application/use-cases/assert-workspace-read-access/assert-workspace-read-access.use-case';
import type { AssertWorkspaceWriteAccessUseCase } from 'src/domain/workspaces/application/use-cases/assert-workspace-write-access/assert-workspace-write-access.use-case';
import { WorkspaceNotFoundError } from 'src/domain/workspaces/application/workspaces.errors';
import { HasPermissionQuery } from 'src/iam/permissions/application/use-cases/has-permission/has-permission.query';
import type { HasPermissionUseCase } from 'src/iam/permissions/application/use-cases/has-permission/has-permission.use-case';
import type {
  CollectiveOwnerAccess,
  CollectiveOwnerPermissions,
} from 'src/iam/teams/application/models/collective-owner.model';
import { GetCollectiveOwnerAccessQuery } from 'src/iam/teams/application/use-cases/get-collective-owner-access/get-collective-owner-access.query';
import type { GetCollectiveOwnerAccessUseCase } from 'src/iam/teams/application/use-cases/get-collective-owner-access/get-collective-owner-access.use-case';

export interface ResourceAccessPolicy<TResource> {
  /** `manage` is also what writing a personal resource takes. */
  permissions: CollectiveOwnerPermissions;
  notFound: (id: UUID) => ApplicationError;
  ownerChangeNotAllowed: (id: UUID) => ApplicationError;
  /**
   * For resources that record their organization: those of another
   * organization are hidden before their owner is looked at.
   */
  organizationOf?: (resource: TResource) => UUID;
}

export interface ResourceAccessDependencies {
  context: ContextService;
  hasPermission: HasPermissionUseCase;
  getCollectiveOwnerAccess: GetCollectiveOwnerAccessUseCase;
  workspaceRead: AssertWorkspaceReadAccessUseCase;
  workspaceWrite: AssertWorkspaceWriteAccessUseCase;
  workspaceExecution: AssertWorkspaceExecutionAccessUseCase;
}

type CollectiveOwnerRef = Extract<ResourceOwnerRef, { type: 'team' | 'org' }>;

/**
 * Who may read, use and manage a resource, decided by its owner. Personal
 * resources are their owner's alone, and writing them also takes the
 * resource's `manage` permission. Workspace resources follow the workspace's
 * read, write and chat access. Team and organization resources follow
 * `GetCollectiveOwnerAccessUseCase` with the resource's permissions.
 * Unreadable resources are reported as the resource's not-found error,
 * readable but unmanageable ones as forbidden.
 */
export abstract class ResourceAccessService<
  TResource extends { id: UUID },
  TTransferable extends TResource = TResource,
> {
  protected constructor(
    protected readonly deps: ResourceAccessDependencies,
    private readonly policy: ResourceAccessPolicy<TResource>,
  ) {}

  abstract ownerOf(resource: TResource): ResourceOwnerRef;

  async requireRead(resource: TResource): Promise<void> {
    const { user, owner } = this.locate(resource);
    if (owner.type === 'workspace') {
      return this.hideWorkspaceDenial(resource, () =>
        this.deps.workspaceRead.execute({ workspaceId: owner.workspaceId }),
      );
    }
    return this.requireNonWorkspaceRead(resource, owner, user);
  }

  /** Workspace resources are used only in chats of their workspace. */
  async requireExecution(resource: TResource, threadId: UUID): Promise<void> {
    const { user, owner } = this.locate(resource);
    if (owner.type === 'workspace') {
      return this.hideWorkspaceDenial(resource, () =>
        this.deps.workspaceExecution.execute({
          workspaceId: owner.workspaceId,
          threadId,
        }),
      );
    }
    return this.requireNonWorkspaceRead(resource, owner, user);
  }

  async requireWrite(resource: TResource): Promise<void> {
    const { user, owner } = this.locate(resource);
    switch (owner.type) {
      case 'personal':
        return this.requirePersonalWrite(resource, owner.userId, user);
      case 'workspace':
        return this.hideWorkspaceDenial(resource, () =>
          this.deps.workspaceWrite.execute({ workspaceId: owner.workspaceId }),
        );
      case 'team':
      case 'org': {
        const access = await this.collectiveAccess(owner, { manage: true });
        if (!access.canRead) throw this.policy.notFound(resource.id);
        if (!access.canManage) throw new UnauthorizedAccessError();
      }
    }
  }

  /**
   * For resources about to be created for, or moved to, their owner, where
   * hiding them makes no sense: a team or the organization the user may not
   * manage is forbidden, and an inaccessible workspace is reported as such.
   */
  async requireCreate(resource: TResource): Promise<void> {
    const { user, owner } = this.locate(resource);
    switch (owner.type) {
      case 'personal':
        return this.requirePersonalWrite(resource, owner.userId, user);
      case 'workspace':
        return this.deps.workspaceWrite.execute({
          workspaceId: owner.workspaceId,
        });
      case 'team':
      case 'org': {
        const access = await this.collectiveAccess(owner, { manage: true });
        if (!access.canManage) throw new UnauthorizedAccessError();
      }
    }
  }

  /**
   * Moving a resource takes the right to manage it, and workspace resources
   * stay put. The new owner is checked with `requireCreate`.
   */
  async requireMovable(resource: TResource): Promise<TTransferable> {
    await this.requireWrite(resource);
    if (this.ownerOf(resource).type === 'workspace') {
      throw this.policy.ownerChangeNotAllowed(resource.id);
    }
    return resource as TTransferable;
  }

  protected async requireManagePermission(user: UserContext): Promise<void> {
    const allowed = await this.deps.hasPermission.execute(
      new HasPermissionQuery(
        user.orgId,
        user.role,
        this.policy.permissions.manage,
      ),
    );
    if (!allowed) throw new UnauthorizedAccessError();
  }

  private locate(resource: TResource): {
    user: UserContext;
    owner: ResourceOwnerRef;
  } {
    const user = getRequiredUserContext(this.deps.context);
    const orgId = this.policy.organizationOf?.(resource);
    if (orgId !== undefined && orgId !== user.orgId) {
      throw this.policy.notFound(resource.id);
    }
    return { user, owner: this.ownerOf(resource) };
  }

  private async requireNonWorkspaceRead(
    resource: TResource,
    owner: Exclude<ResourceOwnerRef, { type: 'workspace' }>,
    user: UserContext,
  ): Promise<void> {
    if (owner.type === 'personal') {
      this.requirePersonalOwner(resource, owner.userId, user);
      return;
    }
    const access = await this.collectiveAccess(owner, { manage: false });
    if (!access.canRead) throw this.policy.notFound(resource.id);
  }

  private async requirePersonalWrite(
    resource: TResource,
    ownerId: UUID,
    user: UserContext,
  ): Promise<void> {
    this.requirePersonalOwner(resource, ownerId, user);
    await this.requireManagePermission(user);
  }

  private requirePersonalOwner(
    resource: TResource,
    ownerId: UUID,
    user: UserContext,
  ): void {
    if (ownerId !== user.userId) throw this.policy.notFound(resource.id);
  }

  private collectiveAccess(
    owner: CollectiveOwnerRef,
    { manage }: { manage: boolean },
  ): Promise<CollectiveOwnerAccess> {
    return this.deps.getCollectiveOwnerAccess.execute(
      new GetCollectiveOwnerAccessQuery(
        owner,
        manage ? this.policy.permissions : undefined,
      ),
    );
  }

  private async hideWorkspaceDenial(
    resource: TResource,
    authorize: () => Promise<void>,
  ): Promise<void> {
    try {
      await authorize();
    } catch (error) {
      if (error instanceof WorkspaceNotFoundError) {
        throw this.policy.notFound(resource.id);
      }
      throw error;
    }
  }
}
