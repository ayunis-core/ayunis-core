import type { UUID } from 'crypto';
import type { ModelMode } from 'src/domain/models/domain/value-objects/model-mode.enum';
import {
  ConflictingModelSelectionError,
  NoModelProvidedError,
} from './threads.errors';

interface ModelSelection {
  modelId?: UUID;
  mode?: ModelMode;
}

type SingleModelSelection =
  | { modelId: UUID; mode?: undefined }
  | { modelId?: undefined; mode: ModelMode };

/** A new chat starts with exactly one of a model or a mode. */
export function assertSingleModelSelection<T extends ModelSelection>(
  selection: T,
  userId: string,
): asserts selection is T & SingleModelSelection {
  if (selection.modelId && selection.mode) {
    throw new ConflictingModelSelectionError();
  }
  if (!selection.modelId && !selection.mode) {
    throw new NoModelProvidedError(userId);
  }
}
