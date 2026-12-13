import { PersonalSkill } from 'src/domain/skills/domain/personal-skill.entity';

jest.mock('@nestjs-cls/transactional', () => ({
  Transactional:
    () =>
    (_target: unknown, _propertyName: string, descriptor: PropertyDescriptor) =>
      descriptor,
}));

import { CreateSkillWithUniqueNameUseCase } from './create-skill-with-unique-name.use-case';
import { CreateSkillWithUniqueNameCommand } from './create-skill-with-unique-name.command';
import type { SkillRepository } from 'src/domain/skills/application/ports/skill.repository.port';

import { SkillNameResolutionError } from 'src/domain/skills/application/skills.errors';
import type { SkillAuthorizationService } from 'src/domain/skills/application/services/skill-authorization.service';
import type { ContextService } from 'src/common/context/services/context.service';
import { getFromUserContext } from 'src/common/context/testing/context.fixtures';
import { UnauthorizedAccessError } from 'src/common/errors/unauthorized-access.error';
import { TeamSkill } from 'src/domain/skills/domain/team-skill.entity';
import { OrgSkill } from 'src/domain/skills/domain/org-skill.entity';
import { randomUUID } from 'crypto';
import type { UUID } from 'crypto';

describe('CreateSkillWithUniqueNameUseCase', () => {
  let useCase: CreateSkillWithUniqueNameUseCase;
  let skillRepository: jest.Mocked<SkillRepository>;
  let authorization: { requireCreate: jest.Mock };

  const userId = randomUUID();
  const orgId = randomUUID();
  const teamId = randomUUID();

  beforeEach(() => {
    skillRepository = {
      create: jest
        .fn()
        .mockImplementation((skill: PersonalSkill) => Promise.resolve(skill)),
      activateSkill: jest.fn().mockResolvedValue(undefined),
      pinSkill: jest.fn().mockResolvedValue(undefined),
      findByNameAndOwner: jest.fn().mockResolvedValue(null),
      findByNameAndCollectiveOwner: jest.fn().mockResolvedValue(null),
    } as unknown as jest.Mocked<SkillRepository>;
    authorization = { requireCreate: jest.fn().mockResolvedValue(undefined) };
    const context = {
      get: jest.fn(getFromUserContext({ userId, orgId })),
    } as unknown as ContextService;

    useCase = new CreateSkillWithUniqueNameUseCase(
      skillRepository,
      authorization as unknown as SkillAuthorizationService,
      context,
    );
  });

  it('should create and activate a skill with the given name when no collision exists', async () => {
    const command = new CreateSkillWithUniqueNameCommand({
      name: 'Summarizer',
      shortDescription: 'Summarizes documents',
      instructions: 'You are a summarizer assistant',
      userId,
    });

    const result = await useCase.execute(command);

    expect(result.name).toBe('Summarizer');
    expect(result.shortDescription).toBe('Summarizes documents');
    expect(result.instructions).toBe('You are a summarizer assistant');
    expect(result).toMatchObject({ userId });
    expect(skillRepository.create).toHaveBeenCalledTimes(1);
    expect(skillRepository.activateSkill).toHaveBeenCalledWith(
      result.id,
      userId,
    );
  });

  it('should append a numeric suffix when the name already exists', async () => {
    skillRepository.findByNameAndOwner.mockImplementation(
      (name: string, ownerId: UUID) =>
        Promise.resolve(
          name === 'Summarizer'
            ? new PersonalSkill({
                name: 'Summarizer',
                shortDescription: 'existing',
                instructions: 'existing',
                userId: ownerId,
              })
            : null,
        ),
    );

    const command = new CreateSkillWithUniqueNameCommand({
      name: 'Summarizer',
      shortDescription: 'Summarizes documents',
      instructions: 'You are a summarizer assistant',
      userId,
    });

    const result = await useCase.execute(command);

    expect(result.name).toBe('Summarizer 2');
  });

  it('should increment suffix until a unique name is found', async () => {
    const existingNames = new Set([
      'Translator',
      'Translator 2',
      'Translator 3',
    ]);
    skillRepository.findByNameAndOwner.mockImplementation((name: string) =>
      Promise.resolve(
        existingNames.has(name)
          ? new PersonalSkill({
              name,
              shortDescription: 'existing',
              instructions: 'existing',
              userId,
            })
          : null,
      ),
    );

    const command = new CreateSkillWithUniqueNameCommand({
      name: 'Translator',
      shortDescription: 'Translates text',
      instructions: 'You are a translator',
      userId,
    });

    const result = await useCase.execute(command);

    expect(result.name).toBe('Translator 4');
  });

  it('should not activate the skill when isActive is false', async () => {
    const command = new CreateSkillWithUniqueNameCommand({
      name: 'Inactive Skill',
      shortDescription: 'Not active',
      instructions: 'Instructions',
      userId,
      isActive: false,
    });

    await useCase.execute(command);

    expect(skillRepository.create).toHaveBeenCalledTimes(1);
    expect(skillRepository.activateSkill).not.toHaveBeenCalled();
  });

  it('should call pinSkill when isPinned is true', async () => {
    const command = new CreateSkillWithUniqueNameCommand({
      name: 'Pinned Skill',
      shortDescription: 'Pinned',
      instructions: 'Instructions',
      userId,
      isPinned: true,
    });

    const result = await useCase.execute(command);

    expect(skillRepository.activateSkill).toHaveBeenCalledWith(
      result.id,
      userId,
    );
    expect(skillRepository.pinSkill).toHaveBeenCalledWith(result.id, userId);
  });

  it('should force activation when isPinned is true and isActive is false', async () => {
    const command = new CreateSkillWithUniqueNameCommand({
      name: 'Pinned But Not Active',
      shortDescription: 'Pinned without explicit activation',
      instructions: 'Instructions',
      userId,
      isActive: false,
      isPinned: true,
    });

    const result = await useCase.execute(command);

    expect(skillRepository.activateSkill).toHaveBeenCalledWith(
      result.id,
      userId,
    );
    expect(skillRepository.pinSkill).toHaveBeenCalledWith(result.id, userId);
  });

  it('should not call pinSkill by default', async () => {
    const command = new CreateSkillWithUniqueNameCommand({
      name: 'Default Skill',
      shortDescription: 'Default',
      instructions: 'Instructions',
      userId,
    });

    await useCase.execute(command);

    expect(skillRepository.activateSkill).toHaveBeenCalled();
    expect(skillRepository.pinSkill).not.toHaveBeenCalled();
  });

  it('should throw when unique name cannot be resolved after max attempts', async () => {
    skillRepository.findByNameAndOwner.mockResolvedValue(
      new PersonalSkill({
        name: 'Collider',
        shortDescription: 'existing',
        instructions: 'existing',
        userId,
      }),
    );

    const command = new CreateSkillWithUniqueNameCommand({
      name: 'Collider',
      shortDescription: 'Always collides',
      instructions: 'This will fail',
      userId,
    });

    await expect(useCase.execute(command)).rejects.toThrow(
      SkillNameResolutionError,
    );
  });

  describe('for an owner other than the caller', () => {
    const teamCommand = (name = 'Summarizer') =>
      new CreateSkillWithUniqueNameCommand({
        name,
        shortDescription: 'Summarizes documents',
        instructions: 'You are a summarizer assistant',
        marketplaceIdentifier: 'summarizer',
        userId,
        owner: { type: 'team', teamId },
      });

    it('creates nothing for a team the caller may not create skills for', async () => {
      authorization.requireCreate.mockRejectedValue(
        new UnauthorizedAccessError(),
      );

      await expect(useCase.execute(teamCommand())).rejects.toThrow(
        UnauthorizedAccessError,
      );
      expect(skillRepository.create).not.toHaveBeenCalled();
    });

    it('creates a personal skill without the right to create skills for others', async () => {
      authorization.requireCreate.mockRejectedValue(
        new UnauthorizedAccessError(),
      );

      const result = await useCase.execute(
        new CreateSkillWithUniqueNameCommand({
          name: 'Summarizer',
          shortDescription: 'Summarizes documents',
          instructions: 'You are a summarizer assistant',
          userId,
        }),
      );

      expect(result).toBeInstanceOf(PersonalSkill);
    });

    it('creates a team skill, switched on for the whole team, named uniquely among the team skills', async () => {
      skillRepository.findByNameAndCollectiveOwner.mockImplementation(
        (name, owner) =>
          Promise.resolve(
            name === 'Summarizer' &&
              'teamId' in owner &&
              owner.teamId === teamId
              ? new TeamSkill({
                  name,
                  shortDescription: 'existing',
                  instructions: 'existing',
                  teamId,
                  isActive: true,
                })
              : null,
          ),
      );

      const result = await useCase.execute(teamCommand());

      expect(result).toBeInstanceOf(TeamSkill);
      expect(result).toMatchObject({
        teamId,
        name: 'Summarizer 2',
        isActive: true,
        marketplaceIdentifier: 'summarizer',
      });
      expect(skillRepository.create).toHaveBeenCalledWith(result);
    });

    it("creates an org skill for the caller's organization", async () => {
      const result = await useCase.execute(
        new CreateSkillWithUniqueNameCommand({
          name: 'Summarizer',
          shortDescription: 'Summarizes documents',
          instructions: 'You are a summarizer assistant',
          userId,
          owner: { type: 'org' },
        }),
      );

      expect(result).toBeInstanceOf(OrgSkill);
      expect(result).toMatchObject({ orgId });
    });
  });
});
