import type { UUID } from 'crypto';
import { SkillsConstants } from './skills.constants';
import { SkillSourceLimitExceededError } from './skills.errors';

export function assertSourceCapacity(
  sourceIds: UUID[],
  additionalCount = 1,
): void {
  if (sourceIds.length + additionalCount > SkillsConstants.MAX_SOURCES) {
    throw new SkillSourceLimitExceededError(SkillsConstants.MAX_SOURCES);
  }
}
