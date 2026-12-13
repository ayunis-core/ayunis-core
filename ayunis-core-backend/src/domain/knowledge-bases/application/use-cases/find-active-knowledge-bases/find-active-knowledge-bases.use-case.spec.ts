import { Test } from '@nestjs/testing';
import { aUserContext } from 'src/common/context/testing/context.fixtures';
import type { UUID } from 'crypto';
import { ContextService } from 'src/common/context/services/context.service';
import { UnexpectedKnowledgeBaseError } from 'src/domain/knowledge-bases/application/knowledge-bases.errors';
import { KnowledgeBaseRepository } from 'src/domain/knowledge-bases/application/ports/knowledge-base.repository.port';
import { PersonalKnowledgeBase } from 'src/domain/knowledge-bases/domain/personal-knowledge-base.entity';
import { FindActiveKnowledgeBasesQuery } from './find-active-knowledge-bases.query';
import { FindActiveKnowledgeBasesUseCase } from './find-active-knowledge-bases.use-case';
import { ListReadableCollectiveOwnersUseCase } from 'src/iam/teams/application/use-cases/list-readable-collective-owners/list-readable-collective-owners.use-case';
import { TeamKnowledgeBase } from 'src/domain/knowledge-bases/domain/team-knowledge-base.entity';

const USER_ID = '11111111-1111-1111-1111-111111111111' as UUID;
const ORG_ID = '22222222-2222-2222-2222-222222222222' as UUID;
const TEAM_ID = '55555555-5555-5555-5555-555555555555' as UUID;
const SCOPE = { userId: USER_ID, orgId: ORG_ID, teamIds: [TEAM_ID] };

async function setup() {
  const repository = { findActiveAccessible: jest.fn() };
  const principal = aUserContext({ userId: USER_ID, orgId: ORG_ID });
  const context = {
    get: jest.fn((key: keyof typeof principal) => principal[key]),
  };
  const module = await Test.createTestingModule({
    providers: [
      FindActiveKnowledgeBasesUseCase,
      { provide: KnowledgeBaseRepository, useValue: repository },
      { provide: ContextService, useValue: context },
      {
        provide: ListReadableCollectiveOwnersUseCase,
        useValue: {
          execute: jest
            .fn()
            .mockResolvedValue({ orgId: ORG_ID, teamIds: [TEAM_ID] }),
        },
      },
    ],
  }).compile();
  return { useCase: module.get(FindActiveKnowledgeBasesUseCase), repository };
}

describe(FindActiveKnowledgeBasesUseCase.name, () => {
  it('returns active knowledge bases the principal can read, including their teams', async () => {
    const active = new PersonalKnowledgeBase({
      name: 'Active regulations',
      orgId: ORG_ID,
      userId: USER_ID,
    });
    const team = new TeamKnowledgeBase({
      name: 'Bauordnung',
      orgId: ORG_ID,
      teamId: TEAM_ID,
      isActive: true,
    });
    const { useCase, repository } = await setup();
    repository.findActiveAccessible.mockResolvedValue([active, team]);

    await expect(useCase.execute()).resolves.toEqual([active, team]);
    expect(repository.findActiveAccessible).toHaveBeenCalledWith(SCOPE, {
      knowledgeBaseId: undefined,
      sourceId: undefined,
    });
  });

  it('limits the active lookup to a requested knowledge base source', async () => {
    const knowledgeBaseId = '33333333-3333-3333-3333-333333333333' as UUID;
    const sourceId = '44444444-4444-4444-4444-444444444444' as UUID;
    const { useCase, repository } = await setup();
    repository.findActiveAccessible.mockResolvedValue([]);

    await expect(
      useCase.execute(
        new FindActiveKnowledgeBasesQuery({ knowledgeBaseId, sourceId }),
      ),
    ).resolves.toEqual([]);
    expect(repository.findActiveAccessible).toHaveBeenCalledWith(SCOPE, {
      knowledgeBaseId,
      sourceId,
    });
  });

  it('wraps unexpected repository errors with the knowledge-base taxonomy', async () => {
    const cause = new Error('database unavailable');
    const { useCase, repository } = await setup();
    repository.findActiveAccessible.mockRejectedValue(cause);

    const execution = useCase.execute();
    await expect(execution).rejects.toBeInstanceOf(
      UnexpectedKnowledgeBaseError,
    );
    await expect(execution).rejects.toMatchObject({ cause });
  });
});
