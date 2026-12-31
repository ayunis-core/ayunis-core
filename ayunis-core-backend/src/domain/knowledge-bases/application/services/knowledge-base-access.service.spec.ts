import { randomUUID } from 'crypto';
import { getFromUserContext } from 'src/common/context/testing/context.fixtures';
import type { ContextService } from 'src/common/context/services/context.service';
import { UnauthorizedAccessError } from 'src/common/errors/unauthorized-access.error';
import {
  KnowledgeBaseNotFoundError,
  KnowledgeBaseOwnerChangeNotAllowedError,
} from 'src/domain/knowledge-bases/application/knowledge-bases.errors';
import { PersonalKnowledgeBase } from 'src/domain/knowledge-bases/domain/personal-knowledge-base.entity';
import { WorkspaceKnowledgeBase } from 'src/domain/knowledge-bases/domain/workspace-knowledge-base.entity';
import { TeamKnowledgeBase } from 'src/domain/knowledge-bases/domain/team-knowledge-base.entity';
import { OrgKnowledgeBase } from 'src/domain/knowledge-bases/domain/org-knowledge-base.entity';
import type { AssertWorkspaceExecutionAccessUseCase } from 'src/domain/workspaces/application/use-cases/assert-workspace-execution-access/assert-workspace-execution-access.use-case';
import type { AssertWorkspaceReadAccessUseCase } from 'src/domain/workspaces/application/use-cases/assert-workspace-read-access/assert-workspace-read-access.use-case';
import type { AssertWorkspaceWriteAccessUseCase } from 'src/domain/workspaces/application/use-cases/assert-workspace-write-access/assert-workspace-write-access.use-case';
import { WorkspaceNotFoundError } from 'src/domain/workspaces/application/workspaces.errors';
import {
  createMockContextService,
  TEST_ORG_ID,
  TEST_USER_ID,
} from 'src/domain/workspaces/testing/workspace.fixtures';
import type { HasPermissionUseCase } from 'src/iam/permissions/application/use-cases/has-permission/has-permission.use-case';
import { Permission } from 'src/iam/permissions/domain/value-objects/permission.enum';
import type { GetCollectiveOwnerAccessUseCase } from 'src/iam/teams/application/use-cases/get-collective-owner-access/get-collective-owner-access.use-case';
import { KnowledgeBaseAccessService } from './knowledge-base-access.service';

function createService(mocks: {
  context: unknown;
  workspaceRead?: { execute: jest.Mock };
  workspaceWrite?: { execute: jest.Mock };
  workspaceExecution?: { execute: jest.Mock };
  getOwnerAccess?: { execute: jest.Mock };
  hasPermission?: { execute: jest.Mock };
}): KnowledgeBaseAccessService {
  const unused = { execute: jest.fn() };
  return new KnowledgeBaseAccessService(
    (mocks.workspaceRead ??
      unused) as unknown as AssertWorkspaceReadAccessUseCase,
    (mocks.workspaceWrite ??
      unused) as unknown as AssertWorkspaceWriteAccessUseCase,
    (mocks.workspaceExecution ??
      unused) as unknown as AssertWorkspaceExecutionAccessUseCase,
    mocks.context as ContextService,
    (mocks.getOwnerAccess ??
      unused) as unknown as GetCollectiveOwnerAccessUseCase,
    (mocks.hasPermission ?? unused) as unknown as HasPermissionUseCase,
  );
}

describe(KnowledgeBaseAccessService.name, () => {
  describe('reading', () => {
    function setup() {
      const userId = randomUUID();
      const orgId = randomUUID();
      const workspaceId = randomUUID();
      const personal = new PersonalKnowledgeBase({
        name: 'Personal regulations',
        userId,
        orgId,
      });
      const workspace = new WorkspaceKnowledgeBase({
        name: 'Workspace regulations',
        workspaceId,
        orgId,
      });
      const workspaceRead = { execute: jest.fn().mockResolvedValue(undefined) };
      const workspaceExecution = {
        execute: jest.fn().mockResolvedValue(undefined),
      };
      const context = {
        get: jest.fn(getFromUserContext({ userId, orgId })),
      };
      const getOwnerAccess = {
        execute: jest
          .fn()
          .mockResolvedValue({ canRead: true, canManage: false }),
      };
      return {
        getOwnerAccess,
        userId,
        orgId,
        personal,
        workspace,
        workspaceRead,
        workspaceExecution,
        context,
        service: createService({
          context,
          workspaceRead,
          workspaceExecution,
          getOwnerAccess,
        }),
      };
    }

    it('allows the owner of a personal knowledge base', async () => {
      const { service, personal } = setup();
      await expect(service.requireRead(personal)).resolves.toBeUndefined();
    });

    it("hides another member's personal knowledge base from reads and tool execution", async () => {
      const setupResult = setup();
      const colleagues = new PersonalKnowledgeBase({
        name: 'Private regulations',
        userId: randomUUID(),
        orgId: setupResult.orgId,
      });
      await expect(
        setupResult.service.requireRead(colleagues),
      ).rejects.toBeInstanceOf(KnowledgeBaseNotFoundError);
      await expect(
        setupResult.service.requireExecution(colleagues, randomUUID()),
      ).rejects.toBeInstanceOf(KnowledgeBaseNotFoundError);
    });

    it('delegates workspace reads to the workspace capability', async () => {
      const { service, workspace, workspaceRead } = setup();
      await expect(service.requireRead(workspace)).resolves.toBeUndefined();
      expect(workspaceRead.execute).toHaveBeenCalledWith({
        workspaceId: workspace.workspaceId,
      });
    });

    it('delegates workspace execution to the authenticated thread capability', async () => {
      const { service, workspace, workspaceExecution } = setup();
      const threadId = randomUUID();
      await expect(
        service.requireExecution(workspace, threadId),
      ).resolves.toBeUndefined();
      expect(workspaceExecution.execute).toHaveBeenCalledWith({
        workspaceId: workspace.workspaceId,
        threadId,
      });
    });

    it('lets the owner execute a personal knowledge base', async () => {
      const { service, personal, workspaceExecution } = setup();
      await expect(
        service.requireExecution(personal, randomUUID()),
      ).resolves.toBeUndefined();
      expect(workspaceExecution.execute).not.toHaveBeenCalled();
    });

    it('hides workspace authorization details behind the resource not-found error', async () => {
      const { service, workspace, workspaceExecution } = setup();
      workspaceExecution.execute.mockRejectedValue(
        new WorkspaceNotFoundError(workspace.workspaceId),
      );
      await expect(
        service.requireExecution(workspace, randomUUID()),
      ).rejects.toBeInstanceOf(KnowledgeBaseNotFoundError);
    });

    it('rejects cross-organization resources before delegating access', async () => {
      const { service, workspace, workspaceRead } = setup();
      const foreign = new WorkspaceKnowledgeBase({
        ...workspace,
        orgId: randomUUID(),
      });
      await expect(service.requireRead(foreign)).rejects.toBeInstanceOf(
        KnowledgeBaseNotFoundError,
      );
      expect(workspaceRead.execute).not.toHaveBeenCalled();
    });

    it.each(['userId', 'orgId'] as const)(
      'requires authenticated %s context',
      async (missing) => {
        const { service, personal, context } = setup();
        context.get.mockImplementation((key: string) =>
          key === missing ? undefined : randomUUID(),
        );
        await expect(service.requireRead(personal)).rejects.toBeInstanceOf(
          UnauthorizedAccessError,
        );
      },
    );

    describe('team-owned knowledge bases', () => {
      it('delegates reads and tool execution to the collective policy', async () => {
        const { service, getOwnerAccess, orgId, workspaceExecution } = setup();
        const team = new TeamKnowledgeBase({
          name: 'Bauordnung',
          orgId,
          teamId: randomUUID(),
        });

        await service.requireRead(team);
        await service.requireExecution(team, randomUUID());

        expect(getOwnerAccess.execute).toHaveBeenCalledTimes(2);
        expect(workspaceExecution.execute).not.toHaveBeenCalled();
      });

      it('propagates a denied collective read', async () => {
        const { service, getOwnerAccess, orgId } = setup();
        const team = new TeamKnowledgeBase({
          name: 'Bauordnung',
          orgId,
          teamId: randomUUID(),
        });
        getOwnerAccess.execute.mockResolvedValue({
          canRead: false,
          canManage: false,
        });

        await expect(service.requireRead(team)).rejects.toBeInstanceOf(
          KnowledgeBaseNotFoundError,
        );
      });
    });
  });

  describe('writing', () => {
    function setup() {
      const context = createMockContextService();
      const workspaceAccess = {
        execute: jest.fn().mockResolvedValue(undefined),
      };
      const personal = new PersonalKnowledgeBase({
        name: 'Private rules',
        orgId: TEST_ORG_ID,
        userId: TEST_USER_ID,
      });
      const workspace = new WorkspaceKnowledgeBase({
        name: 'Workspace rules',
        orgId: TEST_ORG_ID,
        workspaceId: randomUUID(),
      });
      const getOwnerAccess = {
        execute: jest
          .fn()
          .mockResolvedValue({ canRead: true, canManage: true }),
      };
      const hasPermission = { execute: jest.fn().mockResolvedValue(true) };
      return {
        context,
        hasPermission,
        workspaceAccess,
        personal,
        workspace,
        getOwnerAccess,
        policy: createService({
          context,
          workspaceWrite: workspaceAccess,
          getOwnerAccess,
          hasPermission,
        }),
      };
    }

    it('allows personal ownership without querying workspace access', async () => {
      const { policy, personal, workspaceAccess } = setup();
      await expect(policy.requireWrite(personal)).resolves.toBeUndefined();
      expect(workspaceAccess.execute).not.toHaveBeenCalled();
    });
    it('lets a personal owner write only with manage_knowledge_bases', async () => {
      const { policy, personal, hasPermission } = setup();
      hasPermission.execute.mockResolvedValue(false);
      await expect(policy.requireWrite(personal)).rejects.toBeInstanceOf(
        UnauthorizedAccessError,
      );
      await expect(policy.requireCreate(personal)).rejects.toBeInstanceOf(
        UnauthorizedAccessError,
      );
      expect(hasPermission.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          permission: Permission.MANAGE_KNOWLEDGE_BASES,
        }),
      );
    });
    it('does not treat another owner or shared read access as write access', async () => {
      const { policy, workspaceAccess } = setup();
      const personal = new PersonalKnowledgeBase({
        name: 'Shared rules',
        orgId: TEST_ORG_ID,
        userId: randomUUID(),
      });
      await expect(policy.requireWrite(personal)).rejects.toBeInstanceOf(
        KnowledgeBaseNotFoundError,
      );
      expect(workspaceAccess.execute).not.toHaveBeenCalled();
    });
    it('denies objects that are not a supported ownership class', async () => {
      const { policy, personal, workspaceAccess } = setup();
      await expect(
        policy.requireWrite({ ...personal } as PersonalKnowledgeBase),
      ).rejects.toBeInstanceOf(KnowledgeBaseNotFoundError);
      expect(workspaceAccess.execute).not.toHaveBeenCalled();
    });
    it('gates workspace writes on the workspace, not on manage_knowledge_bases', async () => {
      const { policy, workspace, workspaceAccess, hasPermission } = setup();
      hasPermission.execute.mockResolvedValue(false);
      await expect(policy.requireWrite(workspace)).resolves.toBeUndefined();
      expect(workspaceAccess.execute).toHaveBeenCalledWith({
        workspaceId: workspace.workspaceId,
      });
      expect(hasPermission.execute).not.toHaveBeenCalled();
    });
    it('passes on a workspace member’s missing manage_workspace', async () => {
      const { policy, workspace, workspaceAccess } = setup();
      workspaceAccess.execute.mockRejectedValue(new UnauthorizedAccessError());
      await expect(policy.requireWrite(workspace)).rejects.toBeInstanceOf(
        UnauthorizedAccessError,
      );
    });
    it('hides workspace access denial behind resource not found', async () => {
      const { policy, workspace, workspaceAccess } = setup();
      workspaceAccess.execute.mockRejectedValue(
        new WorkspaceNotFoundError(workspace.workspaceId),
      );
      await expect(policy.requireWrite(workspace)).rejects.toBeInstanceOf(
        KnowledgeBaseNotFoundError,
      );
    });
    it('rejects cross-organization ownership before delegation', async () => {
      const { policy, workspace, workspaceAccess } = setup();
      const foreign = new WorkspaceKnowledgeBase({
        ...workspace,
        orgId: randomUUID(),
      });
      await expect(policy.requireWrite(foreign)).rejects.toBeInstanceOf(
        KnowledgeBaseNotFoundError,
      );
      expect(workspaceAccess.execute).not.toHaveBeenCalled();
    });
    it.each(['userId', 'orgId'] as const)(
      'requires authenticated %s',
      async (missing) => {
        const { policy, context, personal } = setup();
        context.get.mockImplementation((key) => {
          if (key === missing) return undefined;
          if (key === 'userId') return TEST_USER_ID;
          if (key === 'orgId') return TEST_ORG_ID;
          return undefined;
        });
        await expect(policy.requireWrite(personal)).rejects.toBeInstanceOf(
          UnauthorizedAccessError,
        );
      },
    );

    describe('team- and org-owned knowledge bases', () => {
      const team = new TeamKnowledgeBase({
        name: 'Bauordnung',
        orgId: TEST_ORG_ID,
        teamId: randomUUID(),
      });
      const org = new OrgKnowledgeBase({
        name: 'Satzungen',
        orgId: TEST_ORG_ID,
      });

      it.each([team, org])(
        'delegates writes to the collective policy',
        async (kb) => {
          const { policy, getOwnerAccess, workspaceAccess } = setup();

          await policy.requireWrite(kb);

          expect(getOwnerAccess.execute).toHaveBeenCalledWith(
            expect.objectContaining({
              permissions: expect.objectContaining({
                manage: Permission.MANAGE_KNOWLEDGE_BASES,
              }),
            }),
          );
          expect(workspaceAccess.execute).not.toHaveBeenCalled();
        },
      );

      it('propagates a denied collective write', async () => {
        const { policy, getOwnerAccess } = setup();
        getOwnerAccess.execute.mockResolvedValue({
          canRead: true,
          canManage: false,
        });

        await expect(policy.requireWrite(team)).rejects.toBeInstanceOf(
          UnauthorizedAccessError,
        );
      });

      it('hides knowledge bases of another organization before asking the policy', async () => {
        const { policy, getOwnerAccess } = setup();
        const foreign = new OrgKnowledgeBase({
          name: 'Satzungen',
          orgId: randomUUID(),
        });

        await expect(policy.requireWrite(foreign)).rejects.toBeInstanceOf(
          KnowledgeBaseNotFoundError,
        );
        expect(getOwnerAccess.execute).not.toHaveBeenCalled();
      });

      it('requires the right to manage the owner to create', async () => {
        const { policy, getOwnerAccess } = setup();

        await policy.requireCreate(team);

        expect(getOwnerAccess.execute).toHaveBeenCalledWith(
          expect.objectContaining({
            owner: { type: 'team', teamId: team.teamId },
            permissions: expect.objectContaining({
              manage: Permission.MANAGE_KNOWLEDGE_BASES,
            }),
          }),
        );
      });
    });
  });

  describe('collective access policy', () => {
    const orgId = TEST_ORG_ID;
    const team = new TeamKnowledgeBase({
      name: 'Bauordnung',
      orgId,
      teamId: randomUUID(),
    });
    const org = new OrgKnowledgeBase({ name: 'Satzungen', orgId });

    function setup(access: { canRead: boolean; canManage: boolean }) {
      const getOwnerAccess = { execute: jest.fn().mockResolvedValue(access) };
      const service = createService({
        context: createMockContextService(),
        getOwnerAccess,
      });
      return { getOwnerAccess, service };
    }

    it('asks for team access with the knowledge-base share permissions', async () => {
      const { service, getOwnerAccess } = setup({
        canRead: true,
        canManage: true,
      });

      await service.requireWrite(team);

      expect(getOwnerAccess.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          owner: { type: 'team', teamId: team.teamId },
          permissions: {
            manage: Permission.MANAGE_KNOWLEDGE_BASES,
            team: Permission.MANAGE_TEAM_KNOWLEDGE_BASES,
            org: Permission.MANAGE_ORG_KNOWLEDGE_BASES,
          },
        }),
      );
    });

    it('asks only for read access to the owning organization when reading', async () => {
      const { service, getOwnerAccess } = setup({
        canRead: true,
        canManage: false,
      });

      await service.requireRead(org);

      expect(getOwnerAccess.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          owner: { type: 'org', orgId },
          permissions: undefined,
        }),
      );
    });

    it('hides knowledge bases the user cannot read', async () => {
      const { service } = setup({ canRead: false, canManage: false });

      await expect(service.requireRead(team)).rejects.toBeInstanceOf(
        KnowledgeBaseNotFoundError,
      );
      await expect(service.requireWrite(team)).rejects.toBeInstanceOf(
        KnowledgeBaseNotFoundError,
      );
    });

    it('forbids changes to readable knowledge bases the user cannot manage', async () => {
      const { service } = setup({ canRead: true, canManage: false });

      await expect(service.requireWrite(org)).rejects.toBeInstanceOf(
        UnauthorizedAccessError,
      );
      await expect(service.requireCreate(org)).rejects.toBeInstanceOf(
        UnauthorizedAccessError,
      );
    });
  });

  describe('requireMovable', () => {
    const workspace = new WorkspaceKnowledgeBase({
      name: 'Projekt',
      orgId: TEST_ORG_ID,
      workspaceId: randomUUID(),
    });

    function setup() {
      const workspaceWrite = {
        execute: jest.fn().mockResolvedValue(undefined),
      };
      const service = createService({
        context: createMockContextService(),
        workspaceWrite,
      });
      return { service, workspaceWrite };
    }

    it('keeps workspace knowledge bases in their workspace', async () => {
      const { service, workspaceWrite } = setup();

      await expect(service.requireMovable(workspace)).rejects.toBeInstanceOf(
        KnowledgeBaseOwnerChangeNotAllowedError,
      );
      expect(workspaceWrite.execute).toHaveBeenCalledWith({
        workspaceId: workspace.workspaceId,
      });
    });

    it('hides workspace knowledge bases the caller cannot manage before saying they cannot move', async () => {
      const { service, workspaceWrite } = setup();
      workspaceWrite.execute.mockRejectedValue(
        new WorkspaceNotFoundError(workspace.workspaceId),
      );

      await expect(service.requireMovable(workspace)).rejects.toBeInstanceOf(
        KnowledgeBaseNotFoundError,
      );
    });
  });
});
