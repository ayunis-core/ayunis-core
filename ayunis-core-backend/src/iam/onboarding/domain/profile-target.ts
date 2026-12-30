import type { UUID } from 'crypto';
import type { MemoryEntry } from 'src/domain/memory/domain/memory-entry.entity';
import type { ReservedMemoryKey } from 'src/domain/memory/domain/memory.constants';
import {
  isMemoryAvailable,
  type PermittedLanguageModel,
} from 'src/domain/models/domain/permitted-model.entity';

const PERSONAL_MEMORY_KEY: ReservedMemoryKey = 'personal';

/** Where a profile chat would keep the profile, and the models it can run on. */
export interface ProfileTarget {
  readonly store: 'memory' | 'instructions';
  readonly qualifyingModels: PermittedLanguageModel[];
}

/**
 * A profile chat saves the profile with a tool, so its model needs tools;
 * the run gives it no onboarding instructions otherwise. Memory is used
 * when a model qualifies for it.
 */
export function selectProfileTarget(
  models: PermittedLanguageModel[],
): ProfileTarget {
  const withTools = models.filter((permit) => permit.model.canUseTools);
  const withMemory = withTools.filter((permit) => isMemoryAvailable(permit));
  if (withMemory.length > 0) {
    return { store: 'memory', qualifyingModels: withMemory };
  }
  // An anonymous run must not write the personal instructions.
  const named = withTools.filter((permit) => !permit.anonymousOnly);
  return { store: 'instructions', qualifyingModels: named };
}

/** The user's default model if it qualifies, else the alphabetically first. */
export function pickProfileModel(
  qualifyingModels: PermittedLanguageModel[],
  defaultModelId: UUID,
): UUID {
  const sorted = [...qualifyingModels].sort((a, b) =>
    a.model.name.localeCompare(b.model.name),
  );
  return (sorted.find((permit) => permit.id === defaultModelId) ?? sorted[0])
    .id;
}

export function isProfileInMemory(entries: MemoryEntry[]): boolean {
  return entries.some(
    (entry) => entry.key === PERSONAL_MEMORY_KEY && entry.content.trim() !== '',
  );
}

export function isProfileInInstructions(instructions?: string): boolean {
  return !!instructions?.trim();
}
