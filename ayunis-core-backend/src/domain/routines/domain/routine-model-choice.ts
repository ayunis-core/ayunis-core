import type { UUID } from 'crypto';
import type { ModelMode } from 'src/domain/models/domain/value-objects/model-mode.enum';

/** What a routine stores; neither a model nor a mode means the owner's default model. */
export type RoutineModelChoice =
  | { modelId: UUID; mode: null }
  | { modelId: null; mode: ModelMode }
  | { modelId: null; mode: null };

export type RoutineModelChoiceResult =
  { ok: true; choice: RoutineModelChoice } | { ok: false };

/** A routine has a model or a mode, never both; choosing one clears the other. */
export function routineModelChoice(requested: {
  modelId?: UUID | null;
  mode?: ModelMode | null;
}): RoutineModelChoiceResult {
  const { modelId, mode } = requested;
  if (modelId && mode) return { ok: false };
  if (mode) return { ok: true, choice: { modelId: null, mode } };
  if (modelId) return { ok: true, choice: { modelId, mode: null } };
  return { ok: true, choice: { modelId: null, mode: null } };
}
