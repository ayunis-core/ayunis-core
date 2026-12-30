import type { PermittedLanguageModel } from './permitted-model.entity';
import type { ModelMode } from './value-objects/model-mode.enum';

export interface ModelModeResolution {
  mode: ModelMode;
  /** Model bound to a new chat with anonymous mode off; null = mode unusable. */
  permittedModel: PermittedLanguageModel | null;
  /** Same, with anonymous mode on (anonymous-only grants qualify). */
  anonymousPermittedModel: PermittedLanguageModel | null;
}

/**
 * The model a new chat in the mode binds. A mode with only anonymous-only
 * candidates still binds; the model then makes the chat anonymous
 * (`isEffectivelyAnonymous`).
 */
export function selectModeModel(
  resolution: ModelModeResolution,
  isAnonymous: boolean,
): PermittedLanguageModel | null {
  if (isAnonymous) return resolution.anonymousPermittedModel;
  return resolution.permittedModel ?? resolution.anonymousPermittedModel;
}
