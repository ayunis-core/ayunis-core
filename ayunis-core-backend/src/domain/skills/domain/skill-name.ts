import type { UUID } from 'crypto';
import { DuplicateSkillNameError } from './skills.errors';

/**
 * Names are unique per owner. `holder` is the skill of the same owner that has
 * the name now; it may be the skill itself.
 */
export function assertNameAvailable(
  name: string,
  skillId: UUID,
  holder: { id: UUID } | null,
): void {
  if (holder && holder.id !== skillId) throw new DuplicateSkillNameError(name);
}

/** The first attempt is the name itself, then "Name 2", "Name 3" and so on. */
export function nameCandidate(baseName: string, attempt: number): string {
  return attempt === 1 ? baseName : `${baseName} ${attempt}`;
}
