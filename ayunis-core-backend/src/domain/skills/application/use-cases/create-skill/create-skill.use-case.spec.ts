import { PersonalSkill } from 'src/domain/skills/domain/personal-skill.entity';
import { TeamSkill } from 'src/domain/skills/domain/team-skill.entity';
import { OrgSkill } from 'src/domain/skills/domain/org-skill.entity';
import { UnauthorizedAccessError } from 'src/common/errors/unauthorized-access.error';
import { getFromUserContext } from 'src/common/context/testing/context.fixtures';
import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';

jest.mock('@nestjs-cls/transactional', () => ({
  Transactional:
    () =>
    (_target: unknown, _propertyName: string, descriptor: PropertyDescriptor) =>
      descriptor,
}));

import { CreateSkillUseCase } from './create-skill.use-case';
import { CreateSkillCommand } from './create-skill.command';
import { SkillRepository } from 'src/domain/skills/application/ports/skill.repository.port';
import { SkillMadeAvailableNotifier } from 'src/domain/skills/application/services/skill-made-available-notifier.service';
import { SkillAuthorizationService } from 'src/domain/skills/application/services/skill-authorization.service';

import { ContextService } from 'src/common/context/services/context.service';
import type { UUID } from 'crypto';
import { SkillInvalidInputError } from 'src/domain/skills/application/skills.errors';
import { DuplicateSkillNameError } from 'src/domain/skills/domain/skills.errors';

describe('CreateSkillUseCase', () => {
  let useCase: CreateSkillUseCase;
  let skillRepository: jest.Mocked<SkillRepository>;
  let authorization: { requireCreate: jest.Mock };

  const mockUserId = '123e4567-e89b-12d3-a456-426614174000' as UUID;

  const mockOrgId = '223e4567-e89b-12d3-a456-426614174999' as UUID;

  beforeAll(async () => {
    const mockSkillRepository = {
      create: jest.fn(),
      findByNameAndOwner: jest.fn(),
      findByNameAndWorkspace: jest.fn(),
      findByNameAndCollectiveOwner: jest.fn(),
      activateSkill: jest.fn(),
      activateWorkspaceSkill: jest.fn(),
    };

    const mockContextService = {
      get: jest.fn(
        getFromUserContext({ userId: mockUserId, orgId: mockOrgId }),
      ),
    } as unknown as jest.Mocked<ContextService>;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateSkillUseCase,
        { provide: SkillRepository, useValue: mockSkillRepository },
        { provide: ContextService, useValue: mockContextService },
        {
          provide: SkillAuthorizationService,
          useValue: { requireCreate: jest.fn() },
        },
        {
          provide: SkillMadeAvailableNotifier,
          useValue: { notify: jest.fn() },
        },
      ],
    }).compile();

    useCase = module.get<CreateSkillUseCase>(CreateSkillUseCase);
    skillRepository = module.get(SkillRepository);
    authorization = module.get(SkillAuthorizationService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should create a skill successfully', async () => {
    const command = new CreateSkillCommand({
      owner: { type: 'personal' },
      name: 'Legal Research',
      shortDescription: 'Research legal topics and find case law.',
      instructions:
        'You are a legal research assistant. Search through legal databases...',
    });

    const expectedSkill = new PersonalSkill({
      name: command.name,
      shortDescription: command.shortDescription,
      instructions: command.instructions,
      userId: mockUserId,
    });

    skillRepository.findByNameAndOwner.mockResolvedValue(null);
    skillRepository.create.mockResolvedValue(expectedSkill);

    const result = await useCase.execute(command);

    expect(skillRepository.findByNameAndOwner).toHaveBeenCalledWith(
      'Legal Research',
      mockUserId,
    );
    expect(skillRepository.create).toHaveBeenCalledWith(
      expect.any(PersonalSkill),
    );
    expect(result.name).toBe('Legal Research');
    expect(result.shortDescription).toBe(
      'Research legal topics and find case law.',
    );
  });

  it('should translate invalid domain names to a skill application error', async () => {
    const command = new CreateSkillCommand({
      owner: { type: 'personal' },
      name: ' Invalid name',
      shortDescription: 'Invalid skill.',
      instructions: 'Invalid instructions.',
    });

    await expect(useCase.execute(command)).rejects.toThrow(
      SkillInvalidInputError,
    );
    expect(skillRepository.findByNameAndOwner).not.toHaveBeenCalled();
    expect(skillRepository.create).not.toHaveBeenCalled();
  });

  it('should reject creation when skill name already exists for the user', async () => {
    const command = new CreateSkillCommand({
      owner: { type: 'personal' },
      name: 'Legal Research',
      shortDescription: 'Duplicate name skill.',
      instructions: 'Some instructions.',
    });

    const existingSkill = new PersonalSkill({
      name: 'Legal Research',
      shortDescription: 'Existing skill.',
      instructions: 'Existing instructions.',
      userId: mockUserId,
    });

    skillRepository.findByNameAndOwner.mockResolvedValue(existingSkill);

    await expect(useCase.execute(command)).rejects.toThrow(
      DuplicateSkillNameError,
    );
    expect(skillRepository.create).not.toHaveBeenCalled();
  });

  it('creates an independently owned workspace skill', async () => {
    const workspaceId = '223e4567-e89b-12d3-a456-426614174001' as UUID;
    const mcpIntegrationId = '423e4567-e89b-12d3-a456-426614174003' as UUID;
    const command = new CreateSkillCommand({
      owner: { type: 'workspace', workspaceId },
      name: 'Workspace legal research',
      shortDescription: 'Researches workspace legal topics.',
      instructions: 'Use the workspace legal sources.',
      mcpIntegrationIds: [mcpIntegrationId],
      isActive: false,
    });
    skillRepository.findByNameAndWorkspace.mockResolvedValue(null);
    skillRepository.create.mockImplementation(async (skill) => skill);

    const result = await useCase.execute(command);

    expect(result).toMatchObject({
      workspaceId,
      mcpIntegrationIds: [mcpIntegrationId],
      sourceIds: [],
      knowledgeBaseIds: [],
    });
    expect(skillRepository.activateSkill).not.toHaveBeenCalled();
    expect(skillRepository.activateWorkspaceSkill).not.toHaveBeenCalled();
  });

  it('should activate the skill when isActive is true in command', async () => {
    const command = new CreateSkillCommand({
      owner: { type: 'personal' },
      name: 'Active Skill',
      shortDescription: 'An active skill.',
      instructions: 'You are an active assistant.',
      isActive: true,
    });

    const createdSkill = new PersonalSkill({
      name: command.name,
      shortDescription: command.shortDescription,
      instructions: command.instructions,
      userId: mockUserId,
    });

    skillRepository.findByNameAndOwner.mockResolvedValue(null);
    skillRepository.create.mockResolvedValue(createdSkill);
    skillRepository.activateSkill.mockResolvedValue(undefined);

    await useCase.execute(command);

    expect(skillRepository.activateSkill).toHaveBeenCalledWith(
      createdSkill.id,
      mockUserId,
    );
  });

  it('activates the skill by default when isActive is not set', async () => {
    const command = new CreateSkillCommand({
      owner: { type: 'personal' },
      name: 'Data Analysis',
      shortDescription: 'Analyze data.',
      instructions: 'You are a data analysis expert.',
    });

    const createdSkill = new PersonalSkill({
      name: command.name,
      shortDescription: command.shortDescription,
      instructions: command.instructions,
      userId: mockUserId,
    });

    skillRepository.findByNameAndOwner.mockResolvedValue(null);
    skillRepository.create.mockResolvedValue(createdSkill);

    await useCase.execute(command);

    expect(skillRepository.activateSkill).toHaveBeenCalledWith(
      expect.any(String),
      mockUserId,
    );
  });

  describe('team- and org-owned skills', () => {
    const teamId = '323e4567-e89b-12d3-a456-426614174002' as UUID;
    const params = {
      name: 'Council minutes',
      shortDescription: 'Drafts council meeting minutes.',
      instructions: 'Summarise each agenda item and its resolution.',
    };

    beforeEach(() => {
      skillRepository.create.mockImplementation((skill) =>
        Promise.resolve(skill),
      );
    });

    it('creates a team skill that is active for everyone by default', async () => {
      const created = await useCase.execute(
        new CreateSkillCommand({ ...params, owner: { type: 'team', teamId } }),
      );

      expect(created).toBeInstanceOf(TeamSkill);
      expect(created).toMatchObject({ teamId, isActive: true });
      expect(authorization.requireCreate).toHaveBeenCalledWith(created);
      expect(skillRepository.findByNameAndCollectiveOwner).toHaveBeenCalledWith(
        params.name,
        { teamId },
      );
      expect(skillRepository.activateSkill).not.toHaveBeenCalled();
    });

    it('creates an inactive org skill in the caller organization', async () => {
      const created = await useCase.execute(
        new CreateSkillCommand({
          ...params,
          owner: { type: 'org' },
          isActive: false,
        }),
      );

      expect(created).toBeInstanceOf(OrgSkill);
      expect(created).toMatchObject({ orgId: mockOrgId, isActive: false });
      expect(skillRepository.findByNameAndCollectiveOwner).toHaveBeenCalledWith(
        params.name,
        { orgId: mockOrgId },
      );
      expect(skillRepository.activateSkill).not.toHaveBeenCalled();
    });

    it('does not create the skill when the caller may not manage the owner', async () => {
      authorization.requireCreate.mockRejectedValueOnce(
        new UnauthorizedAccessError(),
      );

      await expect(
        useCase.execute(
          new CreateSkillCommand({
            ...params,
            owner: { type: 'team', teamId },
          }),
        ),
      ).rejects.toBeInstanceOf(UnauthorizedAccessError);
      expect(skillRepository.create).not.toHaveBeenCalled();
    });

    it('rejects a name already used in the same team', async () => {
      skillRepository.findByNameAndCollectiveOwner.mockResolvedValueOnce(
        new TeamSkill({ ...params, teamId }),
      );

      await expect(
        useCase.execute(
          new CreateSkillCommand({
            ...params,
            owner: { type: 'team', teamId },
          }),
        ),
      ).rejects.toBeInstanceOf(DuplicateSkillNameError);
      expect(skillRepository.create).not.toHaveBeenCalled();
    });
  });
});
