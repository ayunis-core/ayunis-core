import type { APIRequestContext } from '@playwright/test';
import type {
  CreateEmbeddingModelRequestDto,
  EmbeddingModelResponseDto,
  ImageGenerationModelResponseDto,
  LanguageModelResponseDto,
  LanguageModelResponseDtoProvider,
  ModelWithConfigResponseDto,
  OcrModelResponseDto,
  PermittedImageGenerationModelResponseDto,
  PermittedLanguageModelResponseDto,
} from '../generated/ayunisCoreAPI.schemas';
import { config } from '../../config';
import { generatedApi } from './generated-api';

type CatalogModel =
  | LanguageModelResponseDto
  | EmbeddingModelResponseDto
  | ImageGenerationModelResponseDto
  | OcrModelResponseDto;

export interface DefaultModel {
  name: string;
  provider: LanguageModelResponseDtoProvider;
}

interface CreateLanguageCatalogModelInput {
  name: string;
  aliases?: string[];
  displayName: string;
  provider?: LanguageModelResponseDtoProvider;
  contextWindowSize?: number;
  canUseTools?: boolean;
}

export async function createLanguageCatalogModel(
  api: APIRequestContext,
  input: CreateLanguageCatalogModelInput,
): Promise<LanguageModelResponseDto> {
  return generatedApi.superAdminLanguageCatalogModelsControllerCreateLanguageModel(
    {
      ...input,
      aliases: input.aliases ?? [input.name],
      provider: input.provider ?? 'openai',
      contextWindowSize: input.contextWindowSize ?? 128_000,
      canStream: true,
      canUseTools: input.canUseTools ?? false,
      isReasoning: false,
      canVision: false,
      isArchived: false,
      hasProviderFault: false,
    },
    { api },
  );
}

/** For a model with recorded usage, which can no longer be deleted. */
export async function archiveLanguageCatalogModel(
  api: APIRequestContext,
  model: LanguageModelResponseDto,
): Promise<void> {
  await generatedApi.superAdminLanguageCatalogModelsControllerUpdateLanguageModel(
    model.id,
    {
      name: model.name,
      aliases: model.aliases,
      displayName: model.displayName,
      provider: model.provider,
      contextWindowSize: model.contextWindowSize,
      canStream: model.canStream,
      canUseTools: model.canUseTools,
      isReasoning: model.isReasoning,
      canVision: model.canVision,
      hasProviderFault: false,
      isArchived: true,
    },
    { api },
  );
}

export async function createEmbeddingCatalogModel(
  api: APIRequestContext,
  input: Pick<
    CreateEmbeddingModelRequestDto,
    'name' | 'displayName' | 'inputTokenCost' | 'outputTokenCost'
  >,
): Promise<EmbeddingModelResponseDto> {
  return generatedApi.superAdminEmbeddingCatalogModelsControllerCreateEmbeddingModel(
    { ...input, provider: 'openai', dimensions: 1536, isArchived: false },
    { api },
  );
}

export async function getCatalogModel(
  api: APIRequestContext,
  modelId: string,
): Promise<CatalogModel> {
  return generatedApi.superAdminCatalogModelsControllerGetCatalogModelById(
    modelId,
    { api },
  );
}

export async function findCatalogModelByName(
  api: APIRequestContext,
  name: string,
): Promise<CatalogModel | undefined> {
  const models =
    await generatedApi.superAdminCatalogModelsControllerGetAllCatalogModels({
      api,
    });
  return models.find((model) => model.name === name);
}

export async function deleteCatalogModelByName(
  api: APIRequestContext,
  name: string,
): Promise<void> {
  const model = await findCatalogModelByName(api, name);
  if (model) await deleteCatalogModel(api, model.id);
}

export async function deleteCatalogModel(
  api: APIRequestContext,
  modelId: string,
): Promise<void> {
  await generatedApi.superAdminCatalogModelsControllerDeleteCatalogModel(
    modelId,
    { api },
  );
}

export async function permitLanguageModel(
  api: APIRequestContext,
  modelId: string,
): Promise<PermittedLanguageModelResponseDto> {
  await generatedApi.modelsControllerCreatePermittedModel({ modelId }, { api });
  const permittedModel = (
    await generatedApi.modelsControllerGetOrgPermittedLanguageModels({ api })
  ).find((model) => model.modelId === modelId);
  if (!permittedModel) {
    throw new Error(`Permitted language model ${modelId} was not returned`);
  }
  return permittedModel;
}

/** Permits a configured language model the organization does not have yet. */
export async function permitAnotherLanguageModel(
  api: APIRequestContext,
): Promise<PermittedLanguageModelResponseDto> {
  const candidate = (await getConfiguredLanguageCandidates(api)).find(
    (model) => !model.isPermitted,
  );
  if (!candidate) throw new Error('No unpermitted language model left');
  return permitLanguageModel(api, candidate.modelId);
}

export async function removePermittedModel(
  api: APIRequestContext,
  permittedModelId: string,
): Promise<void> {
  await generatedApi.modelsControllerDeletePermittedModel(permittedModelId, {
    api,
  });
}

export async function setPermittedModelAnonymousOnly(
  api: APIRequestContext,
  permittedModelId: string,
  anonymousOnly: boolean,
): Promise<void> {
  await generatedApi.modelsControllerUpdatePermittedModel(
    permittedModelId,
    { anonymousOnly },
    { api },
  );
}

export async function grantTeamLanguageModel(
  api: APIRequestContext,
  teamId: string,
  modelId: string,
): Promise<string> {
  const grant =
    await generatedApi.teamPermittedModelsControllerCreateTeamPermittedModel(
      teamId,
      { modelId },
      { api },
    );
  return grant.id;
}

export async function setMemoryAccess(
  api: APIRequestContext,
  permittedModelId: string,
  memoryAccess: boolean,
): Promise<void> {
  await generatedApi.modelsControllerUpdatePermittedModel(
    permittedModelId,
    { memoryAccess },
    { api },
  );
}

export async function setChatHistoryAccess(
  api: APIRequestContext,
  permittedModelId: string,
  chatHistoryAccess: boolean,
): Promise<void> {
  await generatedApi.modelsControllerUpdatePermittedModel(
    permittedModelId,
    { chatHistoryAccess },
    { api },
  );
}

export async function getOrgLanguageGrant(
  api: APIRequestContext,
  permittedModelId: string,
): Promise<PermittedLanguageModelResponseDto> {
  const grant = (
    await generatedApi.modelsControllerGetOrgPermittedLanguageModels({ api })
  ).find((model) => model.id === permittedModelId);
  if (!grant) throw new Error(`No org grant ${permittedModelId}`);
  return grant;
}

// Raw request for asserting the status of a change that may be denied.
export function requestMemoryAccessChange(
  api: APIRequestContext,
  permittedModelId: string,
  memoryAccess: boolean,
) {
  return api.patch(`${config.apiURL}/api/models/permitted/${permittedModelId}`, {
    data: { memoryAccess },
  });
}

export function requestChatHistoryAccessChange(
  api: APIRequestContext,
  permittedModelId: string,
  chatHistoryAccess: boolean,
) {
  return api.patch(`${config.apiURL}/api/models/permitted/${permittedModelId}`, {
    data: { chatHistoryAccess },
  });
}

export function getConfiguredLanguageCandidates(
  api: APIRequestContext,
): Promise<ModelWithConfigResponseDto[]> {
  return generatedApi.modelsControllerGetAvailableLanguageModels({ api });
}

/** A configured catalog model the organization has not enabled yet. */
export async function findUnpermittedLanguageCandidate(
  api: APIRequestContext,
): Promise<ModelWithConfigResponseDto> {
  const candidate = (await getConfiguredLanguageCandidates(api)).find(
    (model) => !model.isPermitted,
  );
  if (!candidate) {
    throw new Error('No configured organization-unpermitted language candidate');
  }
  return candidate;
}

/** A configured catalog model that can use tools, as an onboarding chat needs. */
export async function findLanguageCandidateWithTools(
  api: APIRequestContext,
): Promise<ModelWithConfigResponseDto> {
  const candidate = (await getConfiguredLanguageCandidates(api)).find(
    (model) => model.canUseTools,
  );
  if (!candidate) {
    throw new Error('No configured language candidate that can use tools');
  }
  return candidate;
}

export function getConfiguredImageCandidates(
  api: APIRequestContext,
): Promise<ModelWithConfigResponseDto[]> {
  return generatedApi.modelsControllerGetAvailableImageGenerationModels({ api });
}

export function getEffectiveLanguageModels(
  api: APIRequestContext,
): Promise<PermittedLanguageModelResponseDto[]> {
  return generatedApi.modelsControllerGetPermittedLanguageModels({ api });
}

export function getEffectiveDefaultModel(
  api: APIRequestContext,
): Promise<PermittedLanguageModelResponseDto | null> {
  return generatedApi
    .modelsDefaultsControllerGetEffectiveDefaultModel({ api })
    .then((response) => response.permittedLanguageModel);
}

export function getTeamLanguageGrants(
  api: APIRequestContext,
  teamId: string,
): Promise<PermittedLanguageModelResponseDto[]> {
  return generatedApi.teamPermittedModelsControllerListTeamPermittedModels(
    teamId,
    { api },
  );
}

export function getTeamImageGrants(
  api: APIRequestContext,
  teamId: string,
): Promise<PermittedImageGenerationModelResponseDto[]> {
  return generatedApi.teamPermittedModelsControllerListTeamImageGenerationModels(
    teamId,
    { api },
  );
}

export async function permitFirstLanguageModelAsDefault(
  api: APIRequestContext,
): Promise<DefaultModel> {
  const model = (await generatedApi.modelsControllerGetAvailableLanguageModels({ api }))[0];
  if (!model) {
    throw new Error(
      'No language models available — seed the stack first: (cd ayunis-core-backend && pnpm seed)',
    );
  }

  await generatedApi.modelsControllerCreatePermittedModel(
    { modelId: model.modelId },
    { api },
  );

  const permittedModelId = (
    await generatedApi.modelsControllerGetAvailableLanguageModels({ api })
  ).find((m) => m.modelId === model.modelId)?.permittedModelId;
  if (!permittedModelId) {
    throw new Error(`Model ${model.name} was permitted but has no permittedModelId`);
  }

  await generatedApi.modelsDefaultsControllerManageOrgDefaultModel(
    { permittedModelId },
    { api },
  );

  return { name: model.name, provider: model.provider };
}

export async function setOrgDefaultModel(
  api: APIRequestContext,
  permittedModelId: string,
): Promise<void> {
  await generatedApi.modelsDefaultsControllerManageOrgDefaultModel(
    { permittedModelId },
    { api },
  );
}

export async function setUserDefaultModel(
  api: APIRequestContext,
  permittedModelId: string,
): Promise<void> {
  await generatedApi.modelsDefaultsControllerManageUserDefaultModel(
    { permittedModelId },
    { api },
  );
}

export async function removeUserDefaultModel(api: APIRequestContext): Promise<void> {
  await generatedApi.modelsDefaultsControllerDeleteUserDefaultModel({ api });
}

// Chat file uploads need a permitted embedding model in the org.
export async function permitEmbeddingModel(api: APIRequestContext): Promise<void> {
  const model = (
    await generatedApi.modelsControllerGetAvailableEmbeddingModels({ api })
  )[0];
  if (!model) throw new Error('No embedding model is available');
  if (!model.permittedModelId) {
    await generatedApi.modelsControllerCreatePermittedModel(
      { modelId: model.modelId },
      { api },
    );
  }
}

export function createOcrCatalogModel(
  superAdminApi: APIRequestContext,
  name: string,
): Promise<OcrModelResponseDto> {
  return generatedApi.superAdminOcrCatalogModelsControllerCreateOcrModel(
    { name, displayName: `E2E OCR ${name}`, provider: 'mistral', isArchived: false },
    { api: superAdminApi },
  );
}

export async function setOcrCatalogModelArchived(
  superAdminApi: APIRequestContext,
  model: OcrModelResponseDto,
  isArchived: boolean,
): Promise<void> {
  await generatedApi.superAdminOcrCatalogModelsControllerUpdateOcrModel(
    model.id,
    {
      name: model.name,
      displayName: model.displayName,
      provider: model.provider,
      isArchived,
    },
    { api: superAdminApi },
  );
}

export function getConfiguredOcrCandidates(
  api: APIRequestContext,
): Promise<ModelWithConfigResponseDto[]> {
  return generatedApi.modelsControllerGetAvailableOcrModels({ api });
}

/** The org's permit of an OCR catalog model, if it has one. */
export async function findOcrPermitId(
  api: APIRequestContext,
  modelId: string,
): Promise<string | undefined> {
  const candidate = (await getConfiguredOcrCandidates(api)).find(
    (model) => model.modelId === modelId,
  );
  return candidate?.permittedModelId ?? undefined;
}

/** Removes the org's permit of an OCR catalog model, if it has one. */
export async function removeOcrPermit(
  api: APIRequestContext,
  modelId: string,
): Promise<void> {
  const permitId = await findOcrPermitId(api, modelId);
  if (permitId) await removePermittedModel(api, permitId);
}

// Raw requests for asserting the status of a change that may be denied.
export function requestAvailableOcrModels(api: APIRequestContext) {
  return api.get(`${config.apiURL}/api/models/available/ocr`);
}

export function requestPermitModel(api: APIRequestContext, modelId: string) {
  return api.post(`${config.apiURL}/api/models/permitted`, {
    data: { modelId },
  });
}

export function requestRemovePermittedModel(
  api: APIRequestContext,
  permittedModelId: string,
) {
  return api.delete(`${config.apiURL}/api/models/permitted/${permittedModelId}`);
}

export function requestTeamModelGrant(
  api: APIRequestContext,
  teamId: string,
  modelId: string,
) {
  return api.post(`${config.apiURL}/api/teams/${teamId}/permitted-models`, {
    data: { modelId },
  });
}
