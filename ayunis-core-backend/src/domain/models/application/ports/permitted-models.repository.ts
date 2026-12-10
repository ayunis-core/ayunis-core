import type { UUID } from 'crypto';
import type {
  PermittedEmbeddingModel,
  PermittedImageGenerationModel,
  PermittedLanguageModel,
  PermittedModel,
  PermittedOcrModel,
} from 'src/domain/models/domain/permitted-model.entity';
import type { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';

export type FindOneParams =
  | {
      id: UUID;
      orgId?: UUID;
    }
  | {
      name: string;
      provider: ModelProvider;
      orgId?: UUID;
    };

/** Omitted fields keep their stored value. */
export interface PermittedModelPolicyUpdate {
  anonymousOnly?: boolean;
  memoryAccess?: boolean;
  chatHistoryAccess?: boolean;
}

export abstract class PermittedModelsRepository {
  abstract findAll(
    orgId: UUID,
    filter?: {
      provider?: ModelProvider;
      modelId?: UUID;
    },
  ): Promise<PermittedModel[]>;
  abstract findOne(params: FindOneParams): Promise<PermittedModel | null>;
  abstract findOneLanguage(
    params: FindOneParams,
  ): Promise<PermittedLanguageModel | null>;
  abstract findOneEmbedding(
    orgId: UUID,
  ): Promise<PermittedEmbeddingModel | null>;
  abstract findOneImageGeneration(
    orgId: UUID,
  ): Promise<PermittedImageGenerationModel | null>;
  /** The org-scoped OCR permit of the org, `null` when it has none or its model is archived. */
  abstract findOneOcr(orgId: UUID): Promise<PermittedOcrModel | null>;
  abstract findManyLanguage(orgId: UUID): Promise<PermittedLanguageModel[]>;
  abstract findManyLanguageByTeam(
    teamId: UUID,
    orgId: UUID,
  ): Promise<PermittedLanguageModel[]>;
  abstract findManyLanguageByTeams(
    teamIds: UUID[],
    orgId: UUID,
  ): Promise<PermittedLanguageModel[]>;
  abstract findManyImageGenerationByTeam(
    teamId: UUID,
    orgId: UUID,
  ): Promise<PermittedImageGenerationModel[]>;
  abstract findManyImageGenerationByTeams(
    teamIds: UUID[],
    orgId: UUID,
  ): Promise<PermittedImageGenerationModel[]>;
  abstract create(permittedModel: PermittedModel): Promise<PermittedModel>;
  abstract createTeamScoped(
    permittedModel: PermittedModel,
  ): Promise<PermittedModel>;
  abstract delete(params: { id: UUID; orgId: UUID }): Promise<void>;
  /** Removes the org's permits of OCR models that have been archived since. */
  abstract deleteArchivedOcr(orgId: UUID): Promise<void>;
  abstract update(params: {
    id: UUID;
    orgId: UUID;
    policy: PermittedModelPolicyUpdate;
  }): Promise<PermittedModel>;
  /** Sets memory and past-chat access on every language-model grant of the org, team grants included. */
  abstract setMemoryAccessForOrg(orgId: UUID, enabled: boolean): Promise<void>;
  abstract findAllByCatalogModelId(
    catalogModelId: UUID,
  ): Promise<PermittedModel[]>;
}
