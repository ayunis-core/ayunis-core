import { randomUUID, type UUID } from 'crypto';
import { PersonalSkill } from './personal-skill.entity';
import { assertSourceCapacity } from './skill-source-capacity';
import {
  SkillSourceAlreadyAssignedError,
  SkillSourceLimitExceededError,
} from './skills.errors';

const sources = (count: number): UUID[] =>
  Array.from({ length: count }, () => randomUUID());

function skillWith(sourceIds: UUID[]) {
  return new PersonalSkill({
    name: 'Council minutes',
    shortDescription: 'Drafts minutes.',
    instructions: 'Summarise.',
    userId: randomUUID(),
    sourceIds,
  });
}

describe('source capacity of a skill', () => {
  it('accepts the 20th source and refuses the 21st', () => {
    const full = skillWith(sources(19)).withSource(randomUUID());

    expect(full.sourceIds).toHaveLength(20);
    expect(() => full.withSource(randomUUID())).toThrow(
      SkillSourceLimitExceededError,
    );
  });

  it('counts every source an upload would add', () => {
    expect(() => assertSourceCapacity(sources(17), 3)).not.toThrow();
    expect(() => assertSourceCapacity(sources(17), 4)).toThrow(
      SkillSourceLimitExceededError,
    );
  });

  it('reports a repeated source as already assigned, even when full', () => {
    const full = skillWith(sources(20));

    expect(() => full.withSource(full.sourceIds[0])).toThrow(
      SkillSourceAlreadyAssignedError,
    );
  });
});
