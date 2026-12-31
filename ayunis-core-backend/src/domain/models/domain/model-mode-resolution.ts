import type { ModelModeEntry } from './model-mode-entry.entity';
import type { LanguageModel } from './models/language.model';
import type { PermittedLanguageModel } from './permitted-model.entity';
import { ModelMode } from './value-objects/model-mode.enum';
import { ModelTier } from './value-objects/model-tier.enum';

export interface ModelModeResolution {
  mode: ModelMode;
  /** Model bound to a new chat with anonymous mode off; null = mode unusable. */
  permittedModel: PermittedLanguageModel | null;
  /** Same, with anonymous mode on (anonymous-only grants qualify). */
  anonymousPermittedModel: PermittedLanguageModel | null;
}

/** Max only takes high-tier models. */
export function isModelAllowedInMode(
  model: LanguageModel,
  mode: ModelMode,
): boolean {
  return mode !== ModelMode.MAX || model.tier === ModelTier.HIGH;
}

/**
 * First enabled entry the caller may use right now. Auto degrades to a
 * faulted model rather than failing; Max does not.
 */
export function resolveModelMode(
  mode: ModelMode,
  entries: ModelModeEntry[],
  permits: PermittedLanguageModel[],
  isAnonymous: boolean,
): PermittedLanguageModel | null {
  const permitByModelId = new Map(permits.map((p) => [p.model.id, p]));
  const candidates = entries
    .filter((e) => e.enabled && !e.model.isArchived)
    // Checked when the list is saved, but a model can be re-tiered later.
    .filter((e) => isModelAllowedInMode(e.model, mode))
    .map((e) => permitByModelId.get(e.model.id))
    .filter(
      (p): p is PermittedLanguageModel =>
        p !== undefined && (isAnonymous || !p.anonymousOnly),
    );

  const healthy = candidates.find((p) => !p.model.hasProviderFault);
  if (healthy) return healthy;
  return mode === ModelMode.AUTO ? (candidates[0] ?? null) : null;
}

export function createModelModeResolution(
  mode: ModelMode,
  entries: ModelModeEntry[],
  permits: PermittedLanguageModel[],
): ModelModeResolution {
  return {
    mode,
    permittedModel: resolveModelMode(mode, entries, permits, false),
    anonymousPermittedModel: resolveModelMode(mode, entries, permits, true),
  };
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

/**
 * The model settings name as the mode's current one. A faulted model is not
 * named, even while chats still bind it.
 */
export function selectModePreviewModel(
  resolution: ModelModeResolution,
): PermittedLanguageModel | null {
  const model = selectModeModel(resolution, false);
  return model?.model.hasProviderFault ? null : model;
}
