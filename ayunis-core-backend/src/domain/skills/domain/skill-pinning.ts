import type { UUID } from 'crypto';
import type { CollectiveSkillState } from './collective-skill.entity';
import { SkillNotActiveError } from './skills.errors';

export function assertPinnable(skillId: UUID, isActive: boolean): void {
  if (!isActive) throw new SkillNotActiveError(skillId);
}

/** Only active skills can be pinned, so a skill created as pinned starts active. */
export function initialSkillState(
  requested: CollectiveSkillState,
): CollectiveSkillState {
  return {
    isActive: requested.isActive || requested.isPinned,
    isPinned: requested.isPinned,
  };
}
