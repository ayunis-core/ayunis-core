import { ActivateWorkspaceSkillByNameUseCase } from 'src/domain/skills/application/use-cases/activate-workspace-skill-by-name/activate-workspace-skill-by-name.use-case';
import { PersonalSkill } from 'src/domain/skills/domain/personal-skill.entity';
import { TeamSkill } from 'src/domain/skills/domain/team-skill.entity';
import { FindActiveCollectiveSkillByNameUseCase } from 'src/domain/skills/application/use-cases/find-active-collective-skill-by-name/find-active-collective-skill-by-name.use-case';
import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import { ActivateSkillToolHandler } from './activate-skill-tool.handler';
import { FindSkillByNameUseCase } from 'src/domain/skills/application/use-cases/find-skill-by-name/find-skill-by-name.use-case';
import { FindThreadUseCase } from 'src/domain/threads/application/use-cases/find-thread/find-thread.use-case';
import { ActivateSkillOnThreadUseCase } from 'src/domain/skills/application/use-cases/activate-skill-on-thread/activate-skill-on-thread.use-case';
import { ActivateSkillOnThreadCommand } from 'src/domain/skills/application/use-cases/activate-skill-on-thread/activate-skill-on-thread.command';
import { FindAlwaysOnTemplateByNameUseCase } from 'src/domain/skill-templates/application/use-cases/find-always-on-template-by-name/find-always-on-template-by-name.use-case';
import { ActivateSkillTool } from 'src/domain/tools/domain/tools/activate-skill-tool.entity';

import { AlwaysOnSkillTemplate } from 'src/domain/skill-templates/domain/always-on-skill-template.entity';
import { Thread } from 'src/domain/threads/domain/thread.entity';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';

describe('ActivateSkillToolHandler', () => {
  let handler: ActivateSkillToolHandler;
  let mockFindSkillByName: jest.Mocked<FindSkillByNameUseCase>;
  let mockFindThread: jest.Mocked<FindThreadUseCase>;
  let mockActivateSkillOnThread: jest.Mocked<ActivateSkillOnThreadUseCase>;
  let mockFindAlwaysOnTemplateByName: jest.Mocked<FindAlwaysOnTemplateByNameUseCase>;

  const activateWorkspace = jest.fn();
  const findCollective = jest.fn();
  const mockThreadId = randomUUID();
  const mockSkillId = randomUUID();

  beforeAll(async () => {
    mockFindSkillByName = {
      execute: jest.fn(),
    } as unknown as jest.Mocked<FindSkillByNameUseCase>;
    mockFindThread = {
      execute: jest.fn(),
    } as unknown as jest.Mocked<FindThreadUseCase>;
    mockActivateSkillOnThread = {
      execute: jest.fn(),
    } as unknown as jest.Mocked<ActivateSkillOnThreadUseCase>;
    mockFindAlwaysOnTemplateByName = {
      execute: jest.fn(),
    } as unknown as jest.Mocked<FindAlwaysOnTemplateByNameUseCase>;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ActivateSkillToolHandler,
        {
          provide: ActivateWorkspaceSkillByNameUseCase,
          useValue: { execute: activateWorkspace },
        },
        { provide: FindSkillByNameUseCase, useValue: mockFindSkillByName },
        { provide: FindThreadUseCase, useValue: mockFindThread },
        {
          provide: ActivateSkillOnThreadUseCase,
          useValue: mockActivateSkillOnThread,
        },
        {
          provide: FindAlwaysOnTemplateByNameUseCase,
          useValue: mockFindAlwaysOnTemplateByName,
        },
        {
          provide: FindActiveCollectiveSkillByNameUseCase,
          useValue: { execute: findCollective },
        },
      ],
    }).compile();

    handler = module.get<ActivateSkillToolHandler>(ActivateSkillToolHandler);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('routes a workspace slug to the trusted thread without resolving a same-named personal skill', async () => {
    activateWorkspace.mockResolvedValue({
      instructions: 'Workspace instructions',
    });
    const result = await handler.execute({
      tool: new ActivateSkillTool(
        new Map([
          ['workspace__budget-analysis', 'Budget Analysis'],
          ['user__budget-analysis', 'Budget Analysis'],
        ]),
      ),
      input: { skill_slug: 'workspace__budget-analysis' },
      context: { threadId: mockThreadId, orgId: randomUUID() },
    });
    expect(result).toBe('Workspace instructions');
    expect(activateWorkspace).toHaveBeenCalledWith({
      threadId: mockThreadId,
      name: 'Budget Analysis',
    });
    expect(mockFindSkillByName.execute).not.toHaveBeenCalled();
  });

  it.each([
    ['team__budget-analysis', 'team'],
    ['org__budget-analysis', 'org'],
  ])(
    'activates the %s skill on the thread without resolving a same-named personal skill',
    async (slug, ownerType) => {
      const skill = new TeamSkill({
        name: 'Budget Analysis',
        shortDescription: 'Analyzes municipal budgets',
        instructions: 'Team instructions',
        teamId: randomUUID(),
        isActive: true,
      });
      const thread = new Thread({ userId: randomUUID(), messages: [] });
      findCollective.mockResolvedValue(skill);
      mockFindThread.execute.mockResolvedValue({ thread });
      mockActivateSkillOnThread.execute.mockResolvedValue({
        instructions: 'Team instructions',
        skillName: skill.name,
      });

      const result = await handler.execute({
        tool: new ActivateSkillTool(
          new Map([
            [slug, 'Budget Analysis'],
            ['user__budget-analysis', 'Budget Analysis'],
          ]),
        ),
        input: { skill_slug: slug },
        context: { threadId: mockThreadId, orgId: randomUUID() },
      });

      expect(result).toBe('Team instructions');
      expect(findCollective).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Budget Analysis', ownerType }),
      );
      expect(mockActivateSkillOnThread.execute).toHaveBeenCalledWith(
        new ActivateSkillOnThreadCommand(skill.id, thread),
      );
      expect(mockFindSkillByName.execute).not.toHaveBeenCalled();
    },
  );

  function createMockSkill(
    overrides?: Partial<ConstructorParameters<typeof PersonalSkill>[0]>,
  ) {
    return new PersonalSkill({
      id: mockSkillId,
      name: 'Budget Analysis',
      shortDescription: 'Analyzes municipal budgets',
      instructions: 'You are a budget analysis assistant.',
      sourceIds: [],
      mcpIntegrationIds: [],
      userId: randomUUID(),
      ...overrides,
    });
  }

  function createMockTemplate(
    overrides?: Partial<ConstructorParameters<typeof AlwaysOnSkillTemplate>[0]>,
  ) {
    return new AlwaysOnSkillTemplate({
      name: 'German Administrative Law',
      shortDescription: 'Administrative law guidance',
      instructions: 'You are a German administrative law expert.',
      isActive: true,
      ...overrides,
    });
  }

  function createToolWithSlugMap(slugMap: Map<string, string>) {
    return new ActivateSkillTool(slugMap);
  }

  describe('user-prefixed slugs', () => {
    it('should route to existing skill flow and return instructions', async () => {
      const skill = createMockSkill();
      const thread = new Thread({
        userId: randomUUID(),
        messages: [],
        sourceAssignments: [],
      });
      const instructions = 'You are a budget analysis assistant.';

      const slugMap = new Map([['user__budget-analysis', 'Budget Analysis']]);
      const tool = createToolWithSlugMap(slugMap);

      mockFindSkillByName.execute.mockResolvedValue(skill);
      mockFindThread.execute.mockResolvedValue({
        thread,
      });
      mockActivateSkillOnThread.execute.mockResolvedValue({
        instructions,
        skillName: 'Budget Analysis',
      });

      const result = await handler.execute({
        tool,
        input: { skill_slug: 'user__budget-analysis' },
        context: { threadId: mockThreadId, orgId: randomUUID() },
      });

      expect(result).toBe(instructions);
      expect(mockFindSkillByName.execute).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Budget Analysis' }),
      );
      expect(mockActivateSkillOnThread.execute).toHaveBeenCalledWith(
        new ActivateSkillOnThreadCommand(skill.id, thread),
      );
      expect(mockFindAlwaysOnTemplateByName.execute).not.toHaveBeenCalled();
    });

    it('should throw ToolExecutionFailedError when user skill is not found', async () => {
      const slugMap = new Map([
        ['user__nonexistent-skill', 'Nonexistent Skill'],
      ]);
      const tool = createToolWithSlugMap(slugMap);

      mockFindSkillByName.execute.mockRejectedValue(
        new Error('Skill with name Nonexistent Skill not found'),
      );

      await expect(
        handler.execute({
          tool,
          input: { skill_slug: 'user__nonexistent-skill' },
          context: { threadId: mockThreadId, orgId: randomUUID() },
        }),
      ).rejects.toThrow(ToolExecutionFailedError);
    });
  });

  describe('system-prefixed slugs', () => {
    it('should route to template lookup and return instructions', async () => {
      const template = createMockTemplate();
      const slugMap = new Map([
        ['system__german-administrative-law', 'German Administrative Law'],
      ]);
      const tool = createToolWithSlugMap(slugMap);

      mockFindAlwaysOnTemplateByName.execute.mockResolvedValue(template);

      const result = await handler.execute({
        tool,
        input: { skill_slug: 'system__german-administrative-law' },
        context: { threadId: mockThreadId, orgId: randomUUID() },
      });

      expect(result).toBe('You are a German administrative law expert.');
      expect(mockFindAlwaysOnTemplateByName.execute).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'German Administrative Law' }),
      );
      expect(mockFindSkillByName.execute).not.toHaveBeenCalled();
      expect(mockActivateSkillOnThread.execute).not.toHaveBeenCalled();
    });

    it('should throw ToolExecutionFailedError when system template is not found', async () => {
      const slugMap = new Map([
        ['system__nonexistent-template', 'Nonexistent Template'],
      ]);
      const tool = createToolWithSlugMap(slugMap);

      mockFindAlwaysOnTemplateByName.execute.mockResolvedValue(null);

      await expect(
        handler.execute({
          tool,
          input: { skill_slug: 'system__nonexistent-template' },
          context: { threadId: mockThreadId, orgId: randomUUID() },
        }),
      ).rejects.toThrow(ToolExecutionFailedError);
    });
  });

  describe('unresolvable slugs', () => {
    it('should throw ToolExecutionFailedError when slug is not in the map', async () => {
      const slugMap = new Map([['user__budget-analysis', 'Budget Analysis']]);
      const tool = createToolWithSlugMap(slugMap);

      // Pass a slug that's not in the enum — bypass validateParams by mocking
      const mockTool = {
        ...tool,
        name: 'activate_skill',
        validateParams: jest
          .fn()
          .mockReturnValue({ skill_slug: 'user__unknown-slug' }),
        resolveOriginalName: tool.resolveOriginalName.bind(tool),
      } as unknown as ActivateSkillTool;

      await expect(
        handler.execute({
          tool: mockTool,
          input: { skill_slug: 'user__unknown-slug' },
          context: { threadId: mockThreadId, orgId: randomUUID() },
        }),
      ).rejects.toThrow(ToolExecutionFailedError);
    });
  });

  describe('error wrapping', () => {
    it('should wrap unexpected errors from FindAlwaysOnTemplateByNameUseCase as ToolExecutionFailedError', async () => {
      const slugMap = new Map([
        ['system__german-administrative-law', 'German Administrative Law'],
      ]);
      const tool = createToolWithSlugMap(slugMap);

      mockFindAlwaysOnTemplateByName.execute.mockRejectedValue(
        new Error('Database connection lost'),
      );

      await expect(
        handler.execute({
          tool,
          input: { skill_slug: 'system__german-administrative-law' },
          context: { threadId: mockThreadId, orgId: randomUUID() },
        }),
      ).rejects.toThrow(ToolExecutionFailedError);
    });

    it('should wrap unexpected errors from ActivateSkillOnThreadUseCase as ToolExecutionFailedError', async () => {
      const skill = createMockSkill();
      const thread = new Thread({
        userId: randomUUID(),
        messages: [],
      });

      const slugMap = new Map([['user__budget-analysis', 'Budget Analysis']]);
      const tool = createToolWithSlugMap(slugMap);

      mockFindSkillByName.execute.mockResolvedValue(skill);
      mockFindThread.execute.mockResolvedValue({
        thread,
      });
      mockActivateSkillOnThread.execute.mockRejectedValue(
        new Error('Database connection lost'),
      );

      await expect(
        handler.execute({
          tool,
          input: { skill_slug: 'user__budget-analysis' },
          context: { threadId: mockThreadId, orgId: randomUUID() },
        }),
      ).rejects.toThrow(ToolExecutionFailedError);
    });
  });
});
