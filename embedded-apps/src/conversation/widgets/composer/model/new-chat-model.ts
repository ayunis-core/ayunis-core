import type {
  DefaultModelSelectionResponseDto,
  PermittedLanguageModelResponseDto,
} from '@/shared/api/schemas';
import { getModeValue } from '@/conversation/features/model-presentation/index.ts';

/** The composer value a new chat starts with: the user's default, else the org's default model, else the first. */
export function defaultComposerValue(
  selection: DefaultModelSelectionResponseDto | null | undefined,
  models: readonly PermittedLanguageModelResponseDto[],
): string | undefined {
  if (selection?.mode) return getModeValue(selection.mode);
  return (
    selection?.permittedModelId ??
    models.find(({ isDefault }) => isDefault)?.id ??
    models[0]?.id
  );
}
