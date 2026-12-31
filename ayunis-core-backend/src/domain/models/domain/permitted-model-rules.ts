import type { UUID } from 'crypto';
import {
  CannotDeleteDefaultModelError,
  CannotDeleteLastModelError,
  DuplicateTeamPermittedModelError,
  MultipleEmbeddingModelsNotAllowedError,
  MultipleImageGenerationModelsNotAllowedError,
  MultipleTeamImageGenerationModelsNotAllowedError,
} from './models.errors';
import { EmbeddingModel } from './models/embedding.model';
import { ImageGenerationModel } from './models/image-generation.model';
import type {
  PermittedLanguageModel,
  PermittedModel,
} from './permitted-model.entity';
import { CannotDeleteLastTeamModelError } from './team-permitted-model.errors';
import { ModelType } from './value-objects/model-type.enum';
import { PermittedModelScope } from './value-objects/permitted-model-scope.enum';

/** An org keeps at least one language model, and its default one. */
export function assertRemovableFromOrg(
  permit: PermittedLanguageModel,
  orgPermits: PermittedLanguageModel[],
): void {
  if (isOnlyPermit(permit, orgPermits)) throw new CannotDeleteLastModelError();
  if (permit.isDefault) throw new CannotDeleteDefaultModelError(permit.id);
}

/**
 * Members of a team with model override only get the team's models, so
 * removing the last one would leave them without any language model.
 */
export function assertRemovableFromOverrideTeam(
  teamId: UUID,
  permit: PermittedLanguageModel,
  teamPermits: PermittedLanguageModel[],
): void {
  if (isOnlyPermit(permit, teamPermits)) {
    throw new CannotDeleteLastTeamModelError(teamId);
  }
}

function isOnlyPermit(
  permit: PermittedLanguageModel,
  permits: PermittedLanguageModel[],
): boolean {
  return permits.length === 1 && permits[0].id === permit.id;
}

export type SingularModelType =
  ModelType.EMBEDDING | ModelType.IMAGE_GENERATION;

/**
 * The model type of which an org may permit only one, or null if the
 * candidate isn't limited. Team grants of image models don't count towards
 * the org's; `assertTeamImageGrantAllowed` limits them.
 */
export function singularModelType(
  candidate: PermittedModel,
): SingularModelType | null {
  if (candidate.model instanceof EmbeddingModel) return ModelType.EMBEDDING;
  if (
    candidate.model instanceof ImageGenerationModel &&
    candidate.scope === PermittedModelScope.ORG
  ) {
    return ModelType.IMAGE_GENERATION;
  }
  return null;
}

export function assertSingularModelIsFree(
  type: SingularModelType,
  candidate: PermittedModel,
  existing: PermittedModel | null,
): void {
  if (!existing) return;
  const { orgId } = candidate;
  const newModelId = candidate.model.id;
  if (type === ModelType.EMBEDDING) {
    throw new MultipleEmbeddingModelsNotAllowedError({
      orgId,
      existingPermittedEmbeddingModelId: existing.id,
      newModelId,
    });
  }
  throw new MultipleImageGenerationModelsNotAllowedError({
    orgId,
    existingPermittedImageGenerationModelId: existing.id,
    newModelId,
  });
}

/** A team is granted at most one image model. */
export function assertTeamImageGrantAllowed(
  teamId: UUID,
  modelId: UUID,
  grantedModelId: UUID | undefined,
): void {
  if (!grantedModelId) return;
  if (grantedModelId === modelId) {
    throw new DuplicateTeamPermittedModelError(teamId, modelId);
  }
  throw new MultipleTeamImageGenerationModelsNotAllowedError(teamId);
}
