import { WorkspaceSkill } from 'src/domain/skills/domain/workspace-skill.entity';
import { randomUUID } from 'crypto';
import { PersonalSkill } from 'src/domain/skills/domain/personal-skill.entity';
import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';

import {
  createLoggerMock,
  type LoggerMock,
} from 'src/common/testing/logger.mock';
import { ActivateSkillOnThreadUseCase } from './activate-skill-on-thread.use-case';
import { ActivateSkillOnThreadCommand } from './activate-skill-on-thread.command';
import { FindActivatableSkillUseCase } from 'src/domain/skills/application/use-cases/find-activatable-skill/find-activatable-skill.use-case';
import { AddSourceToThreadUseCase } from 'src/domain/threads/application/use-cases/add-source-to-thread/add-source-to-thread.use-case';
import { AddMcpIntegrationToThreadUseCase } from 'src/domain/threads/application/use-cases/add-mcp-integration-to-thread/add-mcp-integration-to-thread.use-case';
import { AddKnowledgeBaseToThreadUseCase } from 'src/domain/threads/application/use-cases/add-knowledge-base-to-thread/add-knowledge-base-to-thread.use-case';
import { GetSourcesByIdsUseCase } from 'src/domain/sources/application/use-cases/get-sources-by-ids/get-sources-by-ids.use-case';
import { SourceAlreadyAssignedError } from 'src/domain/threads/application/threads.errors';
import {
  SkillNotFoundError,
  UnexpectedSkillError,
} from 'src/domain/skills/application/skills.errors';
import { KnowledgeBaseNotFoundError } from 'src/domain/knowledge-bases/application/knowledge-bases.errors';
import { McpIntegrationNotFoundError } from 'src/domain/mcp/application/mcp.errors';

import { Thread } from 'src/domain/threads/domain/thread.entity';
import { UrlSource } from 'src/domain/sources/domain/sources/text-source.entity';
import { TextType } from 'src/domain/sources/domain/source-type.enum';
import { SourceStatus } from 'src/domain/sources/domain/source-status.enum';
import type { UUID } from 'crypto';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ContextService } from 'src/common/context/services/context.service';
import { SkillUsedEvent } from 'src/domain/skills/application/events/skill-used.event';
import { SkillEnvironmentService } from 'src/domain/skills/application/services/skill-environment.service';
import { GetEnvironmentAvailabilityUseCase } from 'src/domain/environments/application/use-cases/get-environment-availability/get-environment-availability.use-case';
import { CanAudienceUseEnvironmentUseCase } from 'src/domain/environments/application/use-cases/can-audience-use-environment/can-audience-use-environment.use-case';
import type { EnvironmentAvailability } from 'src/domain/environments/application/use-cases/get-environment-availability/get-environment-availability.result';
import { Environment } from 'src/domain/environments/domain/environment.entity';

describe(ActivateSkillOnThreadUseCase.name, () => {
  let useCase: ActivateSkillOnThreadUseCase;
  let findActivatableSkill: jest.Mocked<FindActivatableSkillUseCase>;
  let addSourceToThreadUseCase: jest.Mocked<AddSourceToThreadUseCase>;
  let addMcpIntegrationToThreadUseCase: jest.Mocked<AddMcpIntegrationToThreadUseCase>;
  let addKnowledgeBaseToThreadUseCase: jest.Mocked<AddKnowledgeBaseToThreadUseCase>;
  let getSourcesByIdsUseCase: jest.Mocked<GetSourcesByIdsUseCase>;
  let getEnvironmentAvailability: jest.Mocked<GetEnvironmentAvailabilityUseCase>;
  let eventEmitter: jest.Mocked<EventEmitter2>;
  let logger: LoggerMock;

  const userId = '123e4567-e89b-12d3-a456-426614174000' as UUID;
  const orgId = '123e4567-e89b-12d3-a456-426614174001' as UUID;
  const skillId = '550e8400-e29b-41d4-a716-446655440000' as UUID;
  const sourceId1 = '660e8400-e29b-41d4-a716-446655440001' as UUID;
  const sourceId2 = '660e8400-e29b-41d4-a716-446655440002' as UUID;
  const mcpIntegrationId1 = '770e8400-e29b-41d4-a716-446655440001' as UUID;
  const mcpIntegrationId2 = '770e8400-e29b-41d4-a716-446655440002' as UUID;
  const knowledgeBaseId1 = '880e8400-e29b-41d4-a716-446655440001' as UUID;
  const knowledgeBaseId2 = '880e8400-e29b-41d4-a716-446655440002' as UUID;

  const makeThread = () =>
    new Thread({
      userId,
      messages: [],
    });

  const makeSkill = (
    overrides?: Partial<ConstructorParameters<typeof PersonalSkill>[0]>,
  ) =>
    new PersonalSkill({
      id: skillId,
      name: 'Legal Research',
      shortDescription: 'Research legal topics.',
      instructions: 'Analyze the legal question thoroughly.',
      sourceIds: [sourceId1, sourceId2],
      mcpIntegrationIds: [mcpIntegrationId1, mcpIntegrationId2],
      knowledgeBaseIds: [knowledgeBaseId1, knowledgeBaseId2],
      userId,
      ...overrides,
    });

  const makeSource = (id: UUID, status: SourceStatus = SourceStatus.READY) =>
    new UrlSource({
      id,
      url: `https://example.com/doc-${id}`,
      name: `Source ${id}`,
      type: TextType.WEB,
      status,
    });

  beforeEach(async () => {
    logger = createLoggerMock();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ActivateSkillOnThreadUseCase,
        {
          provide: FindActivatableSkillUseCase,
          useValue: { execute: jest.fn() },
        },
        {
          provide: AddSourceToThreadUseCase,
          useValue: { execute: jest.fn() },
        },
        {
          provide: AddMcpIntegrationToThreadUseCase,
          useValue: { execute: jest.fn() },
        },
        {
          provide: AddKnowledgeBaseToThreadUseCase,
          useValue: { execute: jest.fn() },
        },
        {
          provide: GetSourcesByIdsUseCase,
          useValue: { execute: jest.fn() },
        },
        {
          provide: EventEmitter2,
          useValue: { emitAsync: jest.fn().mockResolvedValue([]) },
        },
        {
          provide: ContextService,
          useValue: { get: jest.fn().mockReturnValue(orgId) },
        },
        SkillEnvironmentService,
        {
          provide: GetEnvironmentAvailabilityUseCase,
          useValue: {
            execute: jest.fn().mockResolvedValue({ status: 'disabled' }),
          },
        },
        { provide: CanAudienceUseEnvironmentUseCase, useValue: {} },
      ],
    }).compile();

    useCase = module.get(ActivateSkillOnThreadUseCase);
    findActivatableSkill = module.get(FindActivatableSkillUseCase);
    addSourceToThreadUseCase = module.get(AddSourceToThreadUseCase);
    addMcpIntegrationToThreadUseCase = module.get(
      AddMcpIntegrationToThreadUseCase,
    );
    addKnowledgeBaseToThreadUseCase = module.get(
      AddKnowledgeBaseToThreadUseCase,
    );
    getSourcesByIdsUseCase = module.get(GetSourcesByIdsUseCase);
    eventEmitter = module.get(EventEmitter2);
    getEnvironmentAvailability = module.get(GetEnvironmentAvailabilityUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  describe('execute', () => {
    it('should add sources, MCP integrations, and knowledge bases from the skill to the thread', async () => {
      const thread = makeThread();
      const skill = makeSkill();
      const sources = [makeSource(sourceId1), makeSource(sourceId2)];

      findActivatableSkill.execute.mockResolvedValue(skill);
      getSourcesByIdsUseCase.execute.mockResolvedValue(sources);

      const result = await useCase.execute(
        new ActivateSkillOnThreadCommand(skillId, thread),
      );

      expect(findActivatableSkill.execute).toHaveBeenCalledWith({
        skillId,
        thread,
      });
      expect(addSourceToThreadUseCase.execute).toHaveBeenCalledTimes(2);
      expect(addMcpIntegrationToThreadUseCase.execute).toHaveBeenCalledTimes(2);
      expect(addKnowledgeBaseToThreadUseCase.execute).toHaveBeenCalledTimes(2);
      expect(result.instructions).toBe(
        'Analyze the legal question thoroughly.',
      );
      expect(result.skillName).toBe('Legal Research');
    });

    it('loads workspace instructions and attaches resources only when explicitly activated', async () => {
      const thread = makeThread();
      thread.workspaceId = randomUUID();
      const skill = new WorkspaceSkill({
        ...makeSkill(),
        workspaceId: thread.workspaceId,
      });
      findActivatableSkill.execute.mockResolvedValue(skill);
      getSourcesByIdsUseCase.execute.mockResolvedValue([makeSource(sourceId1)]);

      expect(addSourceToThreadUseCase.execute).not.toHaveBeenCalled();
      expect(addMcpIntegrationToThreadUseCase.execute).not.toHaveBeenCalled();
      expect(addKnowledgeBaseToThreadUseCase.execute).not.toHaveBeenCalled();
      const result = await useCase.execute(
        new ActivateSkillOnThreadCommand(skillId, thread),
      );

      expect(findActivatableSkill.execute).toHaveBeenCalledWith({
        skillId,
        thread,
      });
      expect(result).toEqual({
        instructions: skill.instructions,
        skillName: skill.name,
      });
      expect(addSourceToThreadUseCase.execute).toHaveBeenCalledTimes(1);
      expect(addMcpIntegrationToThreadUseCase.execute).toHaveBeenCalledTimes(2);
      expect(addKnowledgeBaseToThreadUseCase.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          threadId: thread.id,
          knowledgeBaseId: knowledgeBaseId1,
          originSkillId: skill.id,
        }),
      );
    });

    it('should emit the used skill after activation succeeds', async () => {
      const thread = makeThread();
      const skill = makeSkill({
        sourceIds: [],
        mcpIntegrationIds: [],
        knowledgeBaseIds: [],
      });

      findActivatableSkill.execute.mockResolvedValue(skill);
      getSourcesByIdsUseCase.execute.mockResolvedValue([]);

      await useCase.execute(new ActivateSkillOnThreadCommand(skillId, thread));

      expect(eventEmitter.emitAsync).toHaveBeenCalledWith(
        SkillUsedEvent.EVENT_NAME,
        new SkillUsedEvent(userId, orgId, skillId, 'Legal Research'),
      );
    });

    it('should return the skill instructions and name', async () => {
      const thread = makeThread();
      const instructions =
        'You are a municipal budget analyst. Provide detailed breakdowns.';
      const skill = makeSkill({
        name: 'Budget Analysis',
        instructions,
        sourceIds: [],
        mcpIntegrationIds: [],
        knowledgeBaseIds: [],
      });

      findActivatableSkill.execute.mockResolvedValue(skill);
      getSourcesByIdsUseCase.execute.mockResolvedValue([]);

      const result = await useCase.execute(
        new ActivateSkillOnThreadCommand(skillId, thread),
      );

      expect(result.instructions).toBe(instructions);
      expect(result.skillName).toBe('Budget Analysis');
    });

    it('should propagate SkillNotFoundError when user cannot access the skill', async () => {
      const thread = makeThread();
      findActivatableSkill.execute.mockRejectedValue(
        new SkillNotFoundError(skillId),
      );

      await expect(
        useCase.execute(new ActivateSkillOnThreadCommand(skillId, thread)),
      ).rejects.toThrow(SkillNotFoundError);

      expect(addSourceToThreadUseCase.execute).not.toHaveBeenCalled();
      expect(addMcpIntegrationToThreadUseCase.execute).not.toHaveBeenCalled();
      expect(addKnowledgeBaseToThreadUseCase.execute).not.toHaveBeenCalled();
    });

    it('should skip sources that are already assigned to the thread', async () => {
      const thread = makeThread();
      const skill = makeSkill({ mcpIntegrationIds: [] });
      const sources = [makeSource(sourceId1), makeSource(sourceId2)];

      findActivatableSkill.execute.mockResolvedValue(skill);
      getSourcesByIdsUseCase.execute.mockResolvedValue(sources);
      addSourceToThreadUseCase.execute
        .mockRejectedValueOnce(new SourceAlreadyAssignedError(sourceId1))
        .mockResolvedValueOnce(undefined);

      const result = await useCase.execute(
        new ActivateSkillOnThreadCommand(skillId, thread),
      );

      expect(addSourceToThreadUseCase.execute).toHaveBeenCalledTimes(2);
      expect(result.instructions).toBe(
        'Analyze the legal question thoroughly.',
      );
    });

    it('should not crash when all sources are already assigned (repeated activation)', async () => {
      const thread = makeThread();
      const skill = makeSkill();
      const sources = [makeSource(sourceId1), makeSource(sourceId2)];

      findActivatableSkill.execute.mockResolvedValue(skill);
      getSourcesByIdsUseCase.execute.mockResolvedValue(sources);
      addSourceToThreadUseCase.execute.mockRejectedValue(
        new SourceAlreadyAssignedError(sourceId1),
      );

      const result = await useCase.execute(
        new ActivateSkillOnThreadCommand(skillId, thread),
      );

      expect(result.instructions).toBe(
        'Analyze the legal question thoroughly.',
      );
    });

    it('should fail with UnexpectedSkillError on unexpected errors from addSourceToThread', async () => {
      const thread = makeThread();
      const skill = makeSkill({ mcpIntegrationIds: [] });
      const sources = [makeSource(sourceId1)];

      findActivatableSkill.execute.mockResolvedValue(skill);
      getSourcesByIdsUseCase.execute.mockResolvedValue(sources);
      addSourceToThreadUseCase.execute.mockRejectedValue(
        new Error('Database connection lost'),
      );

      await expect(
        useCase.execute(new ActivateSkillOnThreadCommand(skillId, thread)),
      ).rejects.toThrow(UnexpectedSkillError);
    });

    it('should copy knowledge bases to the thread with originSkillId', async () => {
      const thread = makeThread();
      const skill = makeSkill({
        sourceIds: [],
        mcpIntegrationIds: [],
        knowledgeBaseIds: [knowledgeBaseId1, knowledgeBaseId2],
      });

      findActivatableSkill.execute.mockResolvedValue(skill);
      getSourcesByIdsUseCase.execute.mockResolvedValue([]);

      await useCase.execute(new ActivateSkillOnThreadCommand(skillId, thread));

      expect(addKnowledgeBaseToThreadUseCase.execute).toHaveBeenCalledTimes(2);
      expect(addKnowledgeBaseToThreadUseCase.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          threadId: thread.id,
          knowledgeBaseId: knowledgeBaseId1,
          originSkillId: skillId,
        }),
      );
      expect(addKnowledgeBaseToThreadUseCase.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          threadId: thread.id,
          knowledgeBaseId: knowledgeBaseId2,
          originSkillId: skillId,
        }),
      );
    });

    it('should work with empty knowledgeBaseIds', async () => {
      const thread = makeThread();
      const skill = makeSkill({
        sourceIds: [],
        mcpIntegrationIds: [],
        knowledgeBaseIds: [],
      });

      findActivatableSkill.execute.mockResolvedValue(skill);
      getSourcesByIdsUseCase.execute.mockResolvedValue([]);

      const result = await useCase.execute(
        new ActivateSkillOnThreadCommand(skillId, thread),
      );

      expect(addKnowledgeBaseToThreadUseCase.execute).not.toHaveBeenCalled();
      expect(result.instructions).toBe(
        'Analyze the legal question thoroughly.',
      );
    });

    it('should log a warning and continue when a knowledge base is not found (stale ID)', async () => {
      const thread = makeThread();
      const skill = makeSkill({
        sourceIds: [],
        mcpIntegrationIds: [],
        knowledgeBaseIds: [knowledgeBaseId1, knowledgeBaseId2],
      });

      findActivatableSkill.execute.mockResolvedValue(skill);
      getSourcesByIdsUseCase.execute.mockResolvedValue([]);
      addKnowledgeBaseToThreadUseCase.execute
        .mockRejectedValueOnce(new KnowledgeBaseNotFoundError(knowledgeBaseId1))
        .mockResolvedValueOnce(undefined);

      const result = await useCase.execute(
        new ActivateSkillOnThreadCommand(skillId, thread),
      );

      expect(addKnowledgeBaseToThreadUseCase.execute).toHaveBeenCalledTimes(2);
      expect(logger.warn).toHaveBeenCalledWith(
        expect.objectContaining({ knowledgeBaseId: knowledgeBaseId1 }),
        'Knowledge base not found, skipping (stale reference)',
      );
      expect(result.instructions).toBe(
        'Analyze the legal question thoroughly.',
      );
    });

    it('should log a warning and continue when an MCP integration is not found (stale ID)', async () => {
      const thread = makeThread();
      const skill = makeSkill({
        sourceIds: [],
        mcpIntegrationIds: [mcpIntegrationId1, mcpIntegrationId2],
        knowledgeBaseIds: [],
      });

      findActivatableSkill.execute.mockResolvedValue(skill);
      getSourcesByIdsUseCase.execute.mockResolvedValue([]);
      addMcpIntegrationToThreadUseCase.execute
        .mockRejectedValueOnce(
          new McpIntegrationNotFoundError(mcpIntegrationId1),
        )
        .mockResolvedValueOnce(undefined);

      const result = await useCase.execute(
        new ActivateSkillOnThreadCommand(skillId, thread),
      );

      expect(addMcpIntegrationToThreadUseCase.execute).toHaveBeenCalledTimes(2);
      expect(logger.warn).toHaveBeenCalledWith(
        expect.objectContaining({ mcpIntegrationId: mcpIntegrationId1 }),
        'MCP integration not found, skipping (stale reference)',
      );
      expect(result.instructions).toBe(
        'Analyze the legal question thoroughly.',
      );
    });

    it('should fail with UnexpectedSkillError on unexpected errors from addMcpIntegrationToThread', async () => {
      const thread = makeThread();
      const skill = makeSkill({
        sourceIds: [],
        mcpIntegrationIds: [mcpIntegrationId1],
        knowledgeBaseIds: [],
      });

      findActivatableSkill.execute.mockResolvedValue(skill);
      getSourcesByIdsUseCase.execute.mockResolvedValue([]);
      addMcpIntegrationToThreadUseCase.execute.mockRejectedValue(
        new Error('Database connection lost'),
      );

      await expect(
        useCase.execute(new ActivateSkillOnThreadCommand(skillId, thread)),
      ).rejects.toThrow(UnexpectedSkillError);
    });

    it('should fail with UnexpectedSkillError on unexpected errors from addKnowledgeBaseToThread', async () => {
      const thread = makeThread();
      const skill = makeSkill({
        sourceIds: [],
        mcpIntegrationIds: [],
        knowledgeBaseIds: [knowledgeBaseId1],
      });

      findActivatableSkill.execute.mockResolvedValue(skill);
      getSourcesByIdsUseCase.execute.mockResolvedValue([]);
      addKnowledgeBaseToThreadUseCase.execute.mockRejectedValue(
        new Error('Database connection lost'),
      );

      await expect(
        useCase.execute(new ActivateSkillOnThreadCommand(skillId, thread)),
      ).rejects.toThrow(UnexpectedSkillError);
    });

    it('should handle repeated activation with knowledge bases (idempotent)', async () => {
      const thread = makeThread();
      const skill = makeSkill({
        sourceIds: [],
        mcpIntegrationIds: [],
        knowledgeBaseIds: [knowledgeBaseId1],
      });

      findActivatableSkill.execute.mockResolvedValue(skill);
      getSourcesByIdsUseCase.execute.mockResolvedValue([]);

      // First activation
      await useCase.execute(new ActivateSkillOnThreadCommand(skillId, thread));
      // Second activation (AddKnowledgeBaseToThreadUseCase is idempotent — returns early)
      await useCase.execute(new ActivateSkillOnThreadCommand(skillId, thread));

      expect(addKnowledgeBaseToThreadUseCase.execute).toHaveBeenCalledTimes(2);
    });

    it('should skip sources with FAILED status and only attach READY sources', async () => {
      const thread = makeThread();
      const skill = makeSkill({
        mcpIntegrationIds: [],
        knowledgeBaseIds: [],
      });
      const readySource = makeSource(sourceId1, SourceStatus.READY);
      const failedSource = makeSource(sourceId2, SourceStatus.FAILED);

      findActivatableSkill.execute.mockResolvedValue(skill);
      getSourcesByIdsUseCase.execute.mockResolvedValue([
        readySource,
        failedSource,
      ]);

      await useCase.execute(new ActivateSkillOnThreadCommand(skillId, thread));

      expect(addSourceToThreadUseCase.execute).toHaveBeenCalledTimes(1);
      expect(addSourceToThreadUseCase.execute).toHaveBeenCalledWith(
        expect.objectContaining({ source: readySource }),
      );
    });

    it('attaches a source being re-indexed, so a model change does not drop it from the thread', async () => {
      const thread = makeThread();
      const skill = makeSkill({
        mcpIntegrationIds: [],
        knowledgeBaseIds: [],
      });
      const reindexingSource = makeSource(sourceId1, SourceStatus.REINDEXING);

      findActivatableSkill.execute.mockResolvedValue(skill);
      getSourcesByIdsUseCase.execute.mockResolvedValue([reindexingSource]);

      await useCase.execute(new ActivateSkillOnThreadCommand(skillId, thread));

      expect(addSourceToThreadUseCase.execute).toHaveBeenCalledWith(
        expect.objectContaining({ source: reindexingSource }),
      );
    });

    it('should skip sources with PROCESSING status', async () => {
      const thread = makeThread();
      const skill = makeSkill({
        mcpIntegrationIds: [],
        knowledgeBaseIds: [],
      });
      const processingSource = makeSource(sourceId1, SourceStatus.PROCESSING);

      findActivatableSkill.execute.mockResolvedValue(skill);
      getSourcesByIdsUseCase.execute.mockResolvedValue([processingSource]);

      await useCase.execute(new ActivateSkillOnThreadCommand(skillId, thread));

      expect(addSourceToThreadUseCase.execute).not.toHaveBeenCalled();
    });

    it('should log a warning for each non-ready source that is skipped', async () => {
      const thread = makeThread();
      const skill = makeSkill({
        mcpIntegrationIds: [],
        knowledgeBaseIds: [],
      });
      const failedSource = makeSource(sourceId1, SourceStatus.FAILED);

      findActivatableSkill.execute.mockResolvedValue(skill);
      getSourcesByIdsUseCase.execute.mockResolvedValue([failedSource]);

      await useCase.execute(new ActivateSkillOnThreadCommand(skillId, thread));

      expect(logger.warn).toHaveBeenCalledWith(
        expect.objectContaining({
          sourceId: sourceId1,
          status: SourceStatus.FAILED,
        }),
        'Skipping non-ready source',
      );
    });
  });

  describe('with a remote environment the skill works with', () => {
    const environment = new Environment({
      id: 'aaaaaaaa-0000-4000-8000-000000000001',
      orgId,
      name: 'Ratsprotokolle',
    });
    const instructions = 'Analyze the legal question thoroughly.';

    async function activate(
      availability: EnvironmentAvailability,
      attachedEnvironmentId: UUID | null = null,
    ): Promise<string> {
      const thread = new Thread({
        userId,
        messages: [],
        environmentId: attachedEnvironmentId,
      });
      findActivatableSkill.execute.mockResolvedValue(
        makeSkill({
          sourceIds: [],
          mcpIntegrationIds: [],
          knowledgeBaseIds: [],
          requiredEnvironmentId: environment.id,
        }),
      );
      getSourcesByIdsUseCase.execute.mockResolvedValue([]);
      getEnvironmentAvailability.execute.mockResolvedValue(availability);
      const result = await useCase.execute(
        new ActivateSkillOnThreadCommand(skillId, thread),
      );
      return result.instructions;
    }

    it('tells the model to request the environment by the name request_environment offers', async () => {
      const result = await activate({ status: 'online', environment });

      expect(result.startsWith(instructions)).toBe(true);
      expect(result).toContain(
        'call request_environment with the name "Ratsprotokolle (aaaaaaaa)"',
      );
    });

    it('tells the model why it cannot request an environment the user may not use, without naming it', async () => {
      const result = await activate({ status: 'not_accessible' });

      expect(result).toContain('a remote environment the user may not use');
      expect(result).not.toContain('Ratsprotokolle');
      expect(result).not.toContain('call request_environment');
    });

    it('tells the model that the environment is offline instead of requesting it', async () => {
      const result = await activate({ status: 'offline', environment });

      expect(result).toContain('"Ratsprotokolle", which is offline');
      expect(result).not.toContain('call request_environment');
    });

    it('tells the model when the chat already uses a different environment', async () => {
      const result = await activate(
        { status: 'online', environment },
        'bbbbbbbb-0000-4000-8000-000000000002',
      );

      expect(result).toContain('a different remote environment');
      expect(result).not.toContain('call request_environment');
    });

    it('returns the instructions alone when the chat already uses the environment', async () => {
      const result = await activate(
        { status: 'online', environment },
        environment.id,
      );

      expect(result).toBe(instructions);
    });

    it('returns the instructions alone while remote environments are off, also in a chat with an environment attached', async () => {
      const fresh = await activate({ status: 'disabled' });
      const attached = await activate(
        { status: 'disabled' },
        'bbbbbbbb-0000-4000-8000-000000000002',
      );

      expect(fresh).toBe(instructions);
      expect(attached).toBe(instructions);
    });
  });
});
