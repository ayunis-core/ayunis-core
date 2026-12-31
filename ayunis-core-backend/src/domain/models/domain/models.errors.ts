import type { UUID } from 'crypto';
import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';

export enum ModelErrorCode {
  MODEL_NOT_FOUND = 'MODEL_NOT_FOUND',
  NO_PERMITTED_EMBEDDING_MODEL = 'NO_PERMITTED_EMBEDDING_MODEL',
  NO_DEFAULT_MODEL_FOUND = 'NO_DEFAULT_MODEL_FOUND',
  ONLY_ANONYMOUS_MODELS_AVAILABLE = 'ONLY_ANONYMOUS_MODELS_AVAILABLE',
  MODEL_INVALID = 'MODEL_INVALID',
  MODEL_PROVIDER_NOT_SUPPORTED = 'MODEL_PROVIDER_NOT_SUPPORTED',
  INFERENCE_FAILED = 'INFERENCE_FAILED',
  INFERENCE_MALFORMED_TOOL_CALL = 'INFERENCE_MALFORMED_TOOL_CALL',
  INFERENCE_TOKEN_LIMIT = 'INFERENCE_TOKEN_LIMIT',
  INFERENCE_ABORTED = 'INFERENCE_ABORTED',
  INFERENCE_IMAGE_TOO_LARGE = 'INFERENCE_IMAGE_TOO_LARGE',
  INFERENCE_INPUT_INVALID = 'INFERENCE_INPUT_INVALID',
  INFERENCE_TIMEOUT = 'INFERENCE_TIMEOUT',
  MODEL_RATE_LIMIT_EXCEEDED = 'MODEL_RATE_LIMIT_EXCEEDED',
  MODEL_DELETION_FAILED = 'MODEL_DELETION_FAILED',
  MODEL_STILL_PERMITTED = 'MODEL_STILL_PERMITTED',
  CANNOT_DELETE_DEFAULT_MODEL = 'CANNOT_DELETE_DEFAULT_MODEL',
  CANNOT_DELETE_LAST_MODEL = 'CANNOT_DELETE_LAST_MODEL',
  MODEL_ALREADY_EXISTS = 'MODEL_ALREADY_EXISTS',
  MODEL_UPDATE_FAILED = 'MODEL_UPDATE_FAILED',
  MODEL_CREATION_FAILED = 'MODEL_CREATION_FAILED',
  MODEL_PROVIDER_INFO_NOT_FOUND = 'MODEL_PROVIDER_INFO_NOT_FOUND',
  MULTIPLE_EMBEDDING_MODELS_NOT_ALLOWED = 'MULTIPLE_EMBEDDING_MODELS_NOT_ALLOWED',
  MULTIPLE_IMAGE_GENERATION_MODELS_NOT_ALLOWED = 'MULTIPLE_IMAGE_GENERATION_MODELS_NOT_ALLOWED',
  IMAGE_GENERATION_MODEL_PROVIDER_NOT_SUPPORTED = 'IMAGE_GENERATION_MODEL_PROVIDER_NOT_SUPPORTED',
  IMAGE_GENERATION_FAILED = 'IMAGE_GENERATION_FAILED',
  IMAGE_CONTENT_POLICY_VIOLATION = 'IMAGE_CONTENT_POLICY_VIOLATION',
  UNEXPECTED_MODEL_ERROR = 'UNEXPECTED_MODEL_ERROR',
  DUPLICATE_PERMITTED_MODEL = 'DUPLICATE_PERMITTED_MODEL',
  DUPLICATE_TEAM_PERMITTED_MODEL = 'DUPLICATE_TEAM_PERMITTED_MODEL',
  TEAM_NOT_FOUND_IN_ORG = 'TEAM_NOT_FOUND_IN_ORG',
  MODEL_NOT_RESTRICTABLE_FOR_TEAM = 'MODEL_NOT_RESTRICTABLE_FOR_TEAM',
  MODEL_NOT_CONFIGURED = 'MODEL_NOT_CONFIGURED',
  MODEL_ARCHIVED = 'MODEL_ARCHIVED',
  MULTIPLE_TEAM_IMAGE_GENERATION_MODELS_NOT_ALLOWED = 'MULTIPLE_TEAM_IMAGE_GENERATION_MODELS_NOT_ALLOWED',
  EFFECTIVE_IMAGE_GENERATION_MODEL_CONFLICT = 'EFFECTIVE_IMAGE_GENERATION_MODEL_CONFLICT',
}

export abstract class ModelError extends ApplicationError {
  constructor(
    message: string,
    code: ModelErrorCode,
    statusCode: number = 400,
    metadata?: ErrorMetadata,
  ) {
    super(message, code, statusCode, metadata);
  }
}

export class EffectiveImageGenerationModelConflictError extends ModelError {
  constructor(orgId: UUID, modelIds: UUID[], metadata?: ErrorMetadata) {
    super(
      `Enabled teams in organization '${orgId}' grant conflicting image-generation models`,
      ModelErrorCode.EFFECTIVE_IMAGE_GENERATION_MODEL_CONFLICT,
      409,
      { ...metadata, orgId, modelIds },
    );
  }
}

export class CannotDeleteDefaultModelError extends ModelError {
  constructor(modelId?: string, metadata?: ErrorMetadata) {
    super(
      `Cannot delete the default model. Please set another model as default first.`,
      ModelErrorCode.CANNOT_DELETE_DEFAULT_MODEL,
      400,
      { ...metadata, modelId },
    );
  }
}

export class CannotDeleteLastModelError extends ModelError {
  constructor(metadata?: ErrorMetadata) {
    super(
      `Cannot delete the last permitted language model in an organization.`,
      ModelErrorCode.CANNOT_DELETE_LAST_MODEL,
      400,
      metadata,
    );
  }
}

export class MultipleEmbeddingModelsNotAllowedError extends ModelError {
  constructor(metadata?: ErrorMetadata) {
    super(
      'Multiple embedding models are not allowed',
      ModelErrorCode.MULTIPLE_EMBEDDING_MODELS_NOT_ALLOWED,
      400,
      metadata,
    );
  }
}

export class MultipleImageGenerationModelsNotAllowedError extends ModelError {
  constructor(metadata?: ErrorMetadata) {
    super(
      'Multiple image-generation models are not allowed',
      ModelErrorCode.MULTIPLE_IMAGE_GENERATION_MODELS_NOT_ALLOWED,
      400,
      metadata,
    );
  }
}

export class DuplicateTeamPermittedModelError extends ModelError {
  constructor(teamId: UUID, modelId: UUID, metadata?: ErrorMetadata) {
    super(
      `Model '${modelId}' is already permitted for team '${teamId}'`,
      ModelErrorCode.DUPLICATE_TEAM_PERMITTED_MODEL,
      409,
      metadata,
    );
  }
}

export class MultipleTeamImageGenerationModelsNotAllowedError extends ModelError {
  constructor(teamId: UUID, metadata?: ErrorMetadata) {
    super(
      `Team '${teamId}' can only be granted one image-generation model`,
      ModelErrorCode.MULTIPLE_TEAM_IMAGE_GENERATION_MODELS_NOT_ALLOWED,
      409,
      metadata,
    );
  }
}
