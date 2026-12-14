import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';

import { randomUUID } from 'crypto';
import { RemoveKnowledgeBaseAssignmentsByOriginSkillUseCase } from './remove-knowledge-base-assignments-by-origin-skill.use-case';
import { RemoveKnowledgeBaseAssignmentsByOriginSkillCommand } from './remove-knowledge-base-assignments-by-origin-skill.command';
import { ThreadsRepository } from 'src/domain/threads/application/ports/threads.repository.port';

describe('RemoveKnowledgeBaseAssignmentsByOriginSkillUseCase', () => {
  let useCase: RemoveKnowledgeBaseAssignmentsByOriginSkillUseCase;
  let threadsRepository: jest.Mocked<ThreadsRepository>;

  beforeAll(async () => {
    const mockThreadsRepository = {
      removeKnowledgeBaseAssignmentsByOriginSkill: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RemoveKnowledgeBaseAssignmentsByOriginSkillUseCase,
        { provide: ThreadsRepository, useValue: mockThreadsRepository },
      ],
    }).compile();

    useCase = module.get(RemoveKnowledgeBaseAssignmentsByOriginSkillUseCase);
    threadsRepository = module.get(ThreadsRepository);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should call repository with correct skillId and userIds', async () => {
    const skillId = randomUUID();
    const userIds = [randomUUID(), randomUUID()];
    const command = new RemoveKnowledgeBaseAssignmentsByOriginSkillCommand(
      skillId,
      userIds,
    );

    await useCase.execute(command);

    expect(
      threadsRepository.removeKnowledgeBaseAssignmentsByOriginSkill,
    ).toHaveBeenCalledWith({
      originSkillId: skillId,
      userIds,
      knowledgeBaseId: undefined,
    });
  });

  it('should pass knowledgeBaseId to repository when provided', async () => {
    const skillId = randomUUID();
    const userIds = [randomUUID()];
    const knowledgeBaseId = randomUUID();
    const command = new RemoveKnowledgeBaseAssignmentsByOriginSkillCommand(
      skillId,
      userIds,
      knowledgeBaseId,
    );

    await useCase.execute(command);

    expect(
      threadsRepository.removeKnowledgeBaseAssignmentsByOriginSkill,
    ).toHaveBeenCalledWith({
      originSkillId: skillId,
      userIds,
      knowledgeBaseId,
    });
  });

  it('removes the assignments of every user when userIds is null', async () => {
    const skillId = randomUUID();
    const knowledgeBaseId = randomUUID();

    await useCase.execute(
      new RemoveKnowledgeBaseAssignmentsByOriginSkillCommand(
        skillId,
        null,
        knowledgeBaseId,
      ),
    );

    expect(
      threadsRepository.removeKnowledgeBaseAssignmentsByOriginSkill,
    ).toHaveBeenCalledWith({
      originSkillId: skillId,
      userIds: null,
      knowledgeBaseId,
    });
  });

  it('should not call repository when userIds is empty', async () => {
    const skillId = randomUUID();
    const command = new RemoveKnowledgeBaseAssignmentsByOriginSkillCommand(
      skillId,
      [],
    );

    await useCase.execute(command);

    expect(
      threadsRepository.removeKnowledgeBaseAssignmentsByOriginSkill,
    ).not.toHaveBeenCalled();
  });
});
