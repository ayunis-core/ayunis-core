import type { UUID } from 'crypto';
import type { ModelModeEntry } from './model-mode-entry.entity';
import {
  createModelModeResolution,
  resolveModelMode,
  selectModeModel,
} from './model-mode-resolution';
import type { PermittedLanguageModel } from './permitted-model.entity';
import { ModelModeDefaultLevel } from './value-objects/model-mode-default-level.enum';
import { ModelMode } from './value-objects/model-mode.enum';

export type DefaultModelSelectionOwner =
  { userId: UUID } | { teamId: UUID } | { orgId: UUID };

/** The default on one level: a concrete permitted model or a mode. */
export type DefaultModelSelection =
  | { kind: 'model'; permittedModel: PermittedLanguageModel }
  | { kind: 'mode'; mode: ModelMode };

export interface SelectedDefaultModel {
  permittedModel: PermittedLanguageModel;
  /** Set when the default came from a mode rather than a concrete model. */
  mode: ModelMode | null;
}

/**
 * The first level with a usable default wins; `selectFallbackDefault` decides
 * when none has one.
 */
export function defaultLevelOrder(
  preferOrganizationDefault: boolean,
): ModelModeDefaultLevel[] {
  const { USER, TEAM, ORG } = ModelModeDefaultLevel;
  return preferOrganizationDefault ? [ORG, USER, TEAM] : [USER, TEAM, ORG];
}

/**
 * Deterministic across several override teams: modes (Auto before Max), then
 * models by name.
 */
export function orderTeamDefaults(
  defaults: DefaultModelSelection[],
  excludedPermittedModelIds: UUID[],
): DefaultModelSelection[] {
  const modes = Object.values(ModelMode)
    .filter((mode) =>
      defaults.some((d) => d.kind === 'mode' && d.mode === mode),
    )
    .map((mode) => ({ kind: 'mode' as const, mode }));
  const models = defaults
    .filter((d) => d.kind === 'model')
    .filter((d) => !excludedPermittedModelIds.includes(d.permittedModel.id))
    .sort((a, b) => compareByName(a.permittedModel, b.permittedModel));
  return [...modes, ...models];
}

/**
 * What a stored default selects from the caller's permits; null when it can't
 * be used right now. A chosen mode may land on an anonymous-only model when
 * nothing else fits (chat creation then binds it only to anonymous chats).
 */
export function selectStoredDefault(
  stored: DefaultModelSelection,
  permits: PermittedLanguageModel[],
  modeEntries: ModelModeEntry[],
): SelectedDefaultModel | null {
  if (stored.kind === 'mode') {
    const { mode } = stored;
    const permittedModel = selectModeModel(
      createModelModeResolution(mode, modeEntries, permits),
      false,
    );
    return permittedModel && { permittedModel, mode };
  }
  const permittedModel = permits.find(
    (permit) => permit.model.id === stored.permittedModel.model.id,
  );
  return permittedModel ? { permittedModel, mode: null } : null;
}

/**
 * Auto, then the first model by name. Nobody chose Auto here, so it stays off
 * anonymous-only models.
 */
export function selectFallbackDefault(
  permits: PermittedLanguageModel[],
  autoEntries: ModelModeEntry[],
): SelectedDefaultModel {
  const auto = resolveModelMode(ModelMode.AUTO, autoEntries, permits, false);
  if (auto) return { permittedModel: auto, mode: ModelMode.AUTO };
  return { permittedModel: [...permits].sort(compareByName)[0], mode: null };
}

function compareByName(
  a: PermittedLanguageModel,
  b: PermittedLanguageModel,
): number {
  return a.model.name.localeCompare(b.model.name);
}
