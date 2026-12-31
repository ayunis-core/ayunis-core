jest.mock('@nestjs-cls/transactional', () => ({
  Transactional: () => (_t: unknown, _p: string, d: PropertyDescriptor) => d,
}));

import { randomUUID } from 'crypto';
import type { SkillRepository } from 'src/domain/skills/application/ports/skill.repository.port';
import type { SkillAuthorizationService } from 'src/domain/skills/application/services/skill-authorization.service';
import { WorkspaceSkill } from 'src/domain/skills/domain/workspace-skill.entity';
import { TeamSkill } from 'src/domain/skills/domain/team-skill.entity';
import { SkillEnvironmentNotAccessibleError } from 'src/domain/skills/application/skills.errors';
import { DuplicateSkillNameError } from 'src/domain/skills/domain/skills.errors';
import { PersonalSkill } from 'src/domain/skills/domain/personal-skill.entity';
import { SkillEnvironmentService } from 'src/domain/skills/application/services/skill-environment.service';
import type { GetEnvironmentAvailabilityUseCase } from 'src/domain/environments/application/use-cases/get-environment-availability/get-environment-availability.use-case';
import type { CanAudienceUseEnvironmentUseCase } from 'src/domain/environments/application/use-cases/can-audience-use-environment/can-audience-use-environment.use-case';
import { Environment } from 'src/domain/environments/domain/environment.entity';
import type { UUID } from 'crypto';
import { UpdateSkillCommand } from './update-skill.command';
import { UpdateSkillUseCase } from './update-skill.use-case';

describe(UpdateSkillUseCase.name, () => {
  it('loads ownership, authorizes workspace writes, and preserves owner scope', async () => {
    const skill = new WorkspaceSkill({
      workspaceId: randomUUID(),
      name: 'Old',
      shortDescription: 'Old',
      instructions: 'Old',
    });
    const repository = {
      findById: jest.fn().mockResolvedValue(skill),
      findByNameAndWorkspace: jest.fn().mockResolvedValue(null),
      update: jest
        .fn()
        .mockImplementation((updated) => Promise.resolve(updated)),
    };
    const authorization = { requireWrite: jest.fn() };
    const useCase = new UpdateSkillUseCase(
      repository as unknown as SkillRepository,
      authorization as unknown as SkillAuthorizationService,
      {} as SkillEnvironmentService,
    );
    const updated = await useCase.execute(
      new UpdateSkillCommand({
        skillId: skill.id,
        name: 'New',
        shortDescription: 'New description',
        instructions: 'New instructions',
      }),
    );
    expect(authorization.requireWrite).toHaveBeenCalledWith(skill);
    expect((updated as WorkspaceSkill).workspaceId).toBe(skill.workspaceId);
    expect(updated.name).toBe('New');
  });

  it('checks name uniqueness within the team and keeps the global state', async () => {
    const teamId = randomUUID();
    const skill = new TeamSkill({
      teamId,
      name: 'Council minutes',
      shortDescription: 'Drafts minutes.',
      instructions: 'Summarise.',
      isActive: true,
      isPinned: true,
    });
    const repository = {
      findById: jest.fn().mockResolvedValue(skill),
      findByNameAndCollectiveOwner: jest.fn().mockResolvedValue(null),
      update: jest
        .fn()
        .mockImplementation((updated) => Promise.resolve(updated)),
    };
    const useCase = new UpdateSkillUseCase(
      repository as unknown as SkillRepository,
      { requireWrite: jest.fn() } as unknown as SkillAuthorizationService,
      {} as SkillEnvironmentService,
    );

    const updated = await useCase.execute(
      new UpdateSkillCommand({
        skillId: skill.id,
        name: 'Committee minutes',
        shortDescription: skill.shortDescription,
        instructions: skill.instructions,
      }),
    );

    expect(repository.findByNameAndCollectiveOwner).toHaveBeenCalledWith(
      'Committee minutes',
      { teamId },
    );
    expect(updated).toBeInstanceOf(TeamSkill);
    expect(updated).toMatchObject({ teamId, isActive: true, isPinned: true });
  });

  it('rejects renaming to a name another skill of the team uses', async () => {
    const teamId = randomUUID();
    const params = { shortDescription: '', instructions: '', teamId };
    const skill = new TeamSkill({ ...params, name: 'Council minutes' });
    const repository = {
      findById: jest.fn().mockResolvedValue(skill),
      findByNameAndCollectiveOwner: jest
        .fn()
        .mockResolvedValue(new TeamSkill({ ...params, name: 'Press release' })),
      update: jest.fn(),
    };
    const useCase = new UpdateSkillUseCase(
      repository as unknown as SkillRepository,
      { requireWrite: jest.fn() } as unknown as SkillAuthorizationService,
      {} as SkillEnvironmentService,
    );

    await expect(
      useCase.execute(
        new UpdateSkillCommand({
          skillId: skill.id,
          name: 'Press release',
          shortDescription: '',
          instructions: '',
        }),
      ),
    ).rejects.toBeInstanceOf(DuplicateSkillNameError);
    expect(repository.update).not.toHaveBeenCalled();
  });

  describe('remote environment', () => {
    const orgId = randomUUID();
    const usable = new Environment({ orgId, name: 'Ratsprotokolle' });
    const colleaguesOnly = randomUUID();

    function setupEnvironmentUpdate(requiredEnvironmentId: UUID | null) {
      const skill = new PersonalSkill({
        userId: randomUUID(),
        name: 'Council minutes',
        shortDescription: 'Drafts minutes.',
        instructions: 'Summarise.',
        requiredEnvironmentId,
      });
      const repository = {
        findById: jest.fn().mockResolvedValue(skill),
        update: jest
          .fn()
          .mockImplementation((updated) => Promise.resolve(updated)),
      };
      const availability = {
        execute: jest.fn(({ environmentId }: { environmentId: UUID }) =>
          Promise.resolve(
            environmentId === usable.id
              ? { status: 'offline', environment: usable }
              : { status: 'not_accessible' },
          ),
        ),
      };
      const useCase = new UpdateSkillUseCase(
        repository as unknown as SkillRepository,
        { requireWrite: jest.fn() } as unknown as SkillAuthorizationService,
        new SkillEnvironmentService(
          availability as unknown as GetEnvironmentAvailabilityUseCase,
          {} as CanAudienceUseEnvironmentUseCase,
        ),
      );
      const update = (environment?: UUID | null) =>
        useCase.execute(
          new UpdateSkillCommand({
            skillId: skill.id,
            name: skill.name,
            shortDescription: skill.shortDescription,
            instructions: 'Summarise the decisions.',
            ...(environment !== undefined && {
              requiredEnvironmentId: environment,
            }),
          }),
        );
      return { update, repository };
    }

    it('saves an environment the user may use, even while it is offline', async () => {
      const { update } = setupEnvironmentUpdate(null);

      const updated = await update(usable.id);

      expect(updated.requiredEnvironmentId).toBe(usable.id);
    });

    it('refuses an environment the user may not use and saves nothing', async () => {
      const { update, repository } = setupEnvironmentUpdate(null);

      await expect(update(colleaguesOnly)).rejects.toBeInstanceOf(
        SkillEnvironmentNotAccessibleError,
      );
      expect(repository.update).not.toHaveBeenCalled();
    });

    it("lets a user who may not use a colleague's chosen environment edit the rest and keeps it", async () => {
      const { update } = setupEnvironmentUpdate(colleaguesOnly);

      const resent = await update(colleaguesOnly);
      const omitted = await update();

      expect(resent.requiredEnvironmentId).toBe(colleaguesOnly);
      expect(omitted.requiredEnvironmentId).toBe(colleaguesOnly);
      expect(omitted.instructions).toBe('Summarise the decisions.');
    });

    it('removes the environment when null is sent', async () => {
      const { update } = setupEnvironmentUpdate(colleaguesOnly);

      const updated = await update(null);

      expect(updated.requiredEnvironmentId).toBeNull();
    });
  });
});
