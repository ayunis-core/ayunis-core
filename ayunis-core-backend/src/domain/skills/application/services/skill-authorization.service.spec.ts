import { randomUUID } from 'crypto';
import { getFromUserContext } from 'src/common/context/testing/context.fixtures';
import type { ContextService } from 'src/common/context/services/context.service';
import { UnauthorizedAccessError } from 'src/common/errors/unauthorized-access.error';
import {
  SkillNotFoundError,
  SkillOwnerChangeNotAllowedError,
} from 'src/domain/skills/application/skills.errors';
import { PersonalSkill } from 'src/domain/skills/domain/personal-skill.entity';
import { WorkspaceSkill } from 'src/domain/skills/domain/workspace-skill.entity';
import { TeamSkill } from 'src/domain/skills/domain/team-skill.entity';
import { OrgSkill } from 'src/domain/skills/domain/org-skill.entity';
import type { AssertWorkspaceExecutionAccessUseCase } from 'src/domain/workspaces/application/use-cases/assert-workspace-execution-access/assert-workspace-execution-access.use-case';
import type { AssertWorkspaceReadAccessUseCase } from 'src/domain/workspaces/application/use-cases/assert-workspace-read-access/assert-workspace-read-access.use-case';
import type { AssertWorkspaceWriteAccessUseCase } from 'src/domain/workspaces/application/use-cases/assert-workspace-write-access/assert-workspace-write-access.use-case';
import { WorkspaceNotFoundError } from 'src/domain/workspaces/application/workspaces.errors';
import type { HasPermissionUseCase } from 'src/iam/permissions/application/use-cases/has-permission/has-permission.use-case';
import { Permission } from 'src/iam/permissions/domain/value-objects/permission.enum';
import type { GetCollectiveOwnerAccessUseCase } from 'src/iam/teams/application/use-cases/get-collective-owner-access/get-collective-owner-access.use-case';
import { SkillAuthorizationService } from './skill-authorization.service';

function setup() {
  const userId = randomUUID();
  const orgId = randomUUID();
  const workspaceId = randomUUID();
  const personal = new PersonalSkill({
    name: 'Legal research',
    shortDescription: 'Research legal questions',
    instructions: 'Use authoritative sources.',
    userId,
  });
  const workspace = new WorkspaceSkill({
    name: 'Permit review',
    shortDescription: 'Review permit requests',
    instructions: 'Use workspace regulations.',
    workspaceId,
  });
  const workspaceRead = { execute: jest.fn().mockResolvedValue(undefined) };
  const workspaceWrite = { execute: jest.fn().mockResolvedValue(undefined) };
  const workspaceExecution = {
    execute: jest.fn().mockResolvedValue(undefined),
  };
  const context = {
    get: jest.fn(getFromUserContext({ userId, orgId })),
  };
  const getOwnerAccess = {
    execute: jest.fn().mockResolvedValue({ canRead: true, canManage: true }),
  };
  const hasPermission = { execute: jest.fn().mockResolvedValue(true) };
  return {
    getOwnerAccess,
    hasPermission,
    userId,
    orgId,
    personal,
    workspace,
    workspaceRead,
    workspaceWrite,
    workspaceExecution,
    context,
    service: new SkillAuthorizationService(
      workspaceRead as unknown as AssertWorkspaceReadAccessUseCase,
      workspaceWrite as unknown as AssertWorkspaceWriteAccessUseCase,
      workspaceExecution as unknown as AssertWorkspaceExecutionAccessUseCase,
      context as unknown as ContextService,
      getOwnerAccess as unknown as GetCollectiveOwnerAccessUseCase,
      hasPermission as unknown as HasPermissionUseCase,
    ),
  };
}

describe(SkillAuthorizationService.name, () => {
  it('allows a personal skill owner to read', async () => {
    const { service, personal } = setup();
    await expect(service.requireRead(personal)).resolves.toBeUndefined();
  });

  it("hides another member's personal skill from reads, writes and chat execution", async () => {
    const { service, personal } = setup();
    const colleagues = new PersonalSkill({ ...personal, userId: randomUUID() });
    await expect(service.requireRead(colleagues)).rejects.toBeInstanceOf(
      SkillNotFoundError,
    );
    await expect(service.requireWrite(colleagues)).rejects.toBeInstanceOf(
      SkillNotFoundError,
    );
    await expect(
      service.requireExecution(colleagues, randomUUID()),
    ).rejects.toBeInstanceOf(SkillNotFoundError);
  });

  it('delegates workspace reads to the workspace capability', async () => {
    const { service, workspace, workspaceRead } = setup();
    await expect(service.requireRead(workspace)).resolves.toBeUndefined();
    expect(workspaceRead.execute).toHaveBeenCalledWith({
      workspaceId: workspace.workspaceId,
    });
  });

  it('lets a personal skill owner write only with manage_skills', async () => {
    const { service, personal, hasPermission } = setup();
    await expect(service.requireWrite(personal)).resolves.toBeUndefined();
    expect(hasPermission.execute).toHaveBeenCalledWith(
      expect.objectContaining({ permission: Permission.MANAGE_SKILLS }),
    );

    hasPermission.execute.mockResolvedValue(false);
    await expect(service.requireWrite(personal)).rejects.toBeInstanceOf(
      UnauthorizedAccessError,
    );
    await expect(service.requireCreate(personal)).rejects.toBeInstanceOf(
      UnauthorizedAccessError,
    );
  });

  it('gates workspace writes on the workspace, not on manage_skills', async () => {
    const { service, workspace, workspaceWrite, hasPermission } = setup();
    hasPermission.execute.mockResolvedValue(false);
    await expect(service.requireWrite(workspace)).resolves.toBeUndefined();
    await expect(service.requireCreate(workspace)).resolves.toBeUndefined();
    expect(workspaceWrite.execute).toHaveBeenCalledWith({
      workspaceId: workspace.workspaceId,
    });
    expect(hasPermission.execute).not.toHaveBeenCalled();
  });

  it('passes on a workspace member’s missing manage_workspace', async () => {
    const { service, workspace, workspaceWrite } = setup();
    workspaceWrite.execute.mockRejectedValue(new UnauthorizedAccessError());
    await expect(service.requireWrite(workspace)).rejects.toBeInstanceOf(
      UnauthorizedAccessError,
    );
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

  it('hides workspace authorization details behind skill not found', async () => {
    const { service, workspace, workspaceExecution } = setup();
    workspaceExecution.execute.mockRejectedValue(
      new WorkspaceNotFoundError(workspace.workspaceId),
    );
    await expect(
      service.requireExecution(workspace, randomUUID()),
    ).rejects.toBeInstanceOf(SkillNotFoundError);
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

  describe.each([
    new TeamSkill({
      name: 'Council minutes',
      shortDescription: 'Drafts council meeting minutes.',
      instructions: 'Summarise each agenda item.',
      teamId: randomUUID(),
    }),
    new OrgSkill({
      name: 'Press release',
      shortDescription: 'Writes press releases.',
      instructions: 'Use the municipal style guide.',
      orgId: randomUUID(),
    }),
  ])('collective skill %#', (skill) => {
    it('delegates reads and execution to the collective access policy', async () => {
      const { service, getOwnerAccess } = setup();

      await service.requireRead(skill);
      await service.requireExecution(skill, randomUUID());

      expect(getOwnerAccess.execute).toHaveBeenCalledTimes(2);
      expect(getOwnerAccess.execute).toHaveBeenCalledWith(
        expect.objectContaining({ permissions: undefined }),
      );
    });

    it('delegates writes to the collective access policy', async () => {
      const { service, getOwnerAccess } = setup();

      await service.requireWrite(skill);

      expect(getOwnerAccess.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          permissions: expect.objectContaining({
            manage: Permission.MANAGE_SKILLS,
          }),
        }),
      );
    });

    it('propagates a denied collective read', async () => {
      const { service, getOwnerAccess } = setup();
      getOwnerAccess.execute.mockResolvedValue({
        canRead: false,
        canManage: false,
      });

      await expect(service.requireRead(skill)).rejects.toBeInstanceOf(
        SkillNotFoundError,
      );
    });
  });

  describe('collective access policy', () => {
    const params = {
      name: 'Council minutes',
      shortDescription: 'Drafts council meeting minutes.',
      instructions: 'Summarise each agenda item.',
    };
    const teamSkill = new TeamSkill({ ...params, teamId: randomUUID() });
    const orgSkill = new OrgSkill({ ...params, orgId: randomUUID() });

    function withAccess(access: { canRead: boolean; canManage: boolean }) {
      const result = setup();
      result.getOwnerAccess.execute.mockResolvedValue(access);
      return result;
    }

    it('asks for team access with the skill share permissions', async () => {
      const { service, getOwnerAccess } = withAccess({
        canRead: true,
        canManage: true,
      });

      await service.requireWrite(teamSkill);

      expect(getOwnerAccess.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          owner: { type: 'team', teamId: teamSkill.teamId },
          permissions: {
            manage: Permission.MANAGE_SKILLS,
            team: Permission.SHARE_SKILLS_WITH_TEAMS,
            org: Permission.SHARE_SKILLS_WITH_ORG,
          },
        }),
      );
    });

    it('asks only for read access of org skills when reading', async () => {
      const { service, getOwnerAccess } = withAccess({
        canRead: true,
        canManage: false,
      });

      await service.requireRead(orgSkill);

      expect(getOwnerAccess.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          owner: { type: 'org', orgId: orgSkill.orgId },
          permissions: undefined,
        }),
      );
    });

    it('hides skills the user cannot read', async () => {
      const { service } = withAccess({ canRead: false, canManage: false });

      await expect(service.requireRead(teamSkill)).rejects.toBeInstanceOf(
        SkillNotFoundError,
      );
      await expect(service.requireWrite(teamSkill)).rejects.toBeInstanceOf(
        SkillNotFoundError,
      );
    });

    it('forbids changes to readable skills the user cannot manage', async () => {
      const { service } = withAccess({ canRead: true, canManage: false });

      await expect(service.requireRead(teamSkill)).resolves.toBeUndefined();
      await expect(service.requireWrite(teamSkill)).rejects.toBeInstanceOf(
        UnauthorizedAccessError,
      );
    });

    it('forbids rather than hides creating for an owner the user cannot manage', async () => {
      const { service } = withAccess({ canRead: false, canManage: false });

      await expect(service.requireCreate(teamSkill)).rejects.toBeInstanceOf(
        UnauthorizedAccessError,
      );
    });

    it('allows managers to create', async () => {
      const { service } = withAccess({ canRead: true, canManage: true });

      await expect(service.requireCreate(orgSkill)).resolves.toBeUndefined();
    });
  });

  describe('requireCreate', () => {
    const params = {
      name: 'Council minutes',
      shortDescription: 'Drafts council meeting minutes.',
      instructions: 'Summarise each agenda item.',
    };

    it.each([
      new TeamSkill({ ...params, teamId: randomUUID() }),
      new OrgSkill({ ...params, orgId: randomUUID() }),
    ])('requires the right to manage the target owner', async (skill) => {
      const { service, getOwnerAccess } = setup();

      await service.requireCreate(skill);

      expect(getOwnerAccess.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          permissions: expect.objectContaining({
            manage: Permission.MANAGE_SKILLS,
          }),
        }),
      );
    });

    it('keeps owner-only creation for personal skills', async () => {
      const { service, personal } = setup();
      const foreign = new PersonalSkill({ ...personal, userId: randomUUID() });

      await expect(service.requireCreate(personal)).resolves.toBeUndefined();
      await expect(service.requireCreate(foreign)).rejects.toBeInstanceOf(
        SkillNotFoundError,
      );
    });
  });

  describe('requireMovable', () => {
    it('keeps workspace skills in their workspace', async () => {
      const { service, workspace, workspaceWrite } = setup();

      await expect(service.requireMovable(workspace)).rejects.toBeInstanceOf(
        SkillOwnerChangeNotAllowedError,
      );
      expect(workspaceWrite.execute).toHaveBeenCalledWith({
        workspaceId: workspace.workspaceId,
      });
    });

    it('hides workspace skills the caller cannot manage before saying they cannot move', async () => {
      const { service, workspace, workspaceWrite } = setup();
      workspaceWrite.execute.mockRejectedValue(
        new WorkspaceNotFoundError(workspace.workspaceId),
      );

      await expect(service.requireMovable(workspace)).rejects.toBeInstanceOf(
        SkillNotFoundError,
      );
    });
  });

  describe('requireTextImprovement', () => {
    it('lets a workspace editor without manage_skills improve a workspace skill', async () => {
      const { service, workspace, workspaceWrite, hasPermission } = setup();
      hasPermission.execute.mockResolvedValue(false);

      await expect(
        service.requireTextImprovement(workspace.workspaceId),
      ).resolves.toBeUndefined();
      expect(workspaceWrite.execute).toHaveBeenCalledWith({
        workspaceId: workspace.workspaceId,
      });
    });

    it('denies a workspace member who may not manage the workspace, even with manage_skills', async () => {
      const { service, workspace, workspaceWrite } = setup();
      workspaceWrite.execute.mockRejectedValue(new UnauthorizedAccessError());

      await expect(
        service.requireTextImprovement(workspace.workspaceId),
      ).rejects.toBeInstanceOf(UnauthorizedAccessError);
    });

    it('hides a workspace from a non-member', async () => {
      const { service, workspace, workspaceWrite } = setup();
      workspaceWrite.execute.mockRejectedValue(
        new WorkspaceNotFoundError(workspace.workspaceId),
      );

      await expect(
        service.requireTextImprovement(workspace.workspaceId),
      ).rejects.toBeInstanceOf(WorkspaceNotFoundError);
    });

    it('keeps manage_skills as the gate outside workspaces', async () => {
      const { service, hasPermission, workspaceWrite } = setup();
      await expect(service.requireTextImprovement()).resolves.toBeUndefined();

      hasPermission.execute.mockResolvedValue(false);
      await expect(service.requireTextImprovement()).rejects.toBeInstanceOf(
        UnauthorizedAccessError,
      );
      expect(workspaceWrite.execute).not.toHaveBeenCalled();
    });
  });
});
