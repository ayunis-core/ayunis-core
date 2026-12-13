import { WorkspaceSkill } from 'src/domain/skills/domain/workspace-skill.entity';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import { SkillRepository } from 'src/domain/skills/application/ports/skill.repository.port';

import { GetSkillsByIdsQuery } from './get-skills-by-ids.query';
import { GetSkillsByIdsUseCase } from './get-skills-by-ids.use-case';

describe(GetSkillsByIdsUseCase.name, () => {
  it('loads workspace skills by trusted ids', async () => {
    const workspaceId = randomUUID();
    const skill = new WorkspaceSkill({
      name: 'Workspace skill',
      shortDescription: 'A workspace-owned skill.',
      instructions: 'Use workspace context.',
      workspaceId,
    });
    const repository = {
      findByIds: jest.fn().mockResolvedValue([skill]),
    };
    const module = await Test.createTestingModule({
      providers: [
        GetSkillsByIdsUseCase,
        { provide: SkillRepository, useValue: repository },
      ],
    }).compile();

    await expect(
      module
        .get(GetSkillsByIdsUseCase)
        .execute(new GetSkillsByIdsQuery([skill.id])),
    ).resolves.toEqual([skill]);
    expect(repository.findByIds).toHaveBeenCalledWith([skill.id]);
  });

  it('does not query for an empty id list', async () => {
    const repository = { findByIds: jest.fn() };
    const module = await Test.createTestingModule({
      providers: [
        GetSkillsByIdsUseCase,
        { provide: SkillRepository, useValue: repository },
      ],
    }).compile();

    await expect(
      module.get(GetSkillsByIdsUseCase).execute(new GetSkillsByIdsQuery([])),
    ).resolves.toEqual([]);
    expect(repository.findByIds).not.toHaveBeenCalled();
  });
});
