import type { APIRequestContext, APIResponse } from "@playwright/test";
import { config } from "../../config";
import type {
  CreateRecordingTemplateDto,
  RecordingTemplateDefaultResponseDto,
  RecordingTemplateDefaultsControllerFindEffectiveParams,
  RecordingTemplateResponseDto,
  RecordingTemplatesControllerFindAllParams,
  SetRecordingTemplateDefaultDto,
  UpdateRecordingTemplateDto,
} from "../generated/ayunisCoreAPI.schemas";
import { generatedApi } from "./generated-api";

export const BUILT_IN_RECORDING_TEMPLATE_ID =
  "00000000-0000-0000-0000-000000000000";

export function createRecordingTemplate(
  api: APIRequestContext,
  template: CreateRecordingTemplateDto,
): Promise<RecordingTemplateResponseDto> {
  return generatedApi.recordingTemplatesControllerCreate(template, { api });
}

export function getRecordingTemplate(
  api: APIRequestContext,
  templateId: string,
): Promise<RecordingTemplateResponseDto> {
  return generatedApi.recordingTemplatesControllerFindOne(templateId, { api });
}

export async function listRecordingTemplateIds(
  api: APIRequestContext,
  scope: RecordingTemplatesControllerFindAllParams = { ownerType: "personal" },
): Promise<string[]> {
  const { data } = await generatedApi.recordingTemplatesControllerFindAll(
    scope,
    { api },
  );
  return data.map(({ id }) => id);
}

// Raw requests for asserting the status of calls that may be denied; `apiURL`
// targets another backend (e.g. the one started with recordings disabled).
export function requestRecordingTemplates(
  api: APIRequestContext,
  scope: RecordingTemplatesControllerFindAllParams = { ownerType: "personal" },
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.get(`${apiURL}/api/recording-templates`, { params: scope });
}

export function requestRecordingTemplate(
  api: APIRequestContext,
  templateId: string,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.get(`${apiURL}/api/recording-templates/${templateId}`);
}

export function requestRecordingTemplateCreation(
  api: APIRequestContext,
  template: CreateRecordingTemplateDto,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.post(`${apiURL}/api/recording-templates`, { data: template });
}

export function requestRecordingTemplateUpdate(
  api: APIRequestContext,
  templateId: string,
  content: UpdateRecordingTemplateDto,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.put(`${apiURL}/api/recording-templates/${templateId}`, {
    data: content,
  });
}

export function requestRecordingTemplateDeletion(
  api: APIRequestContext,
  templateId: string,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.delete(`${apiURL}/api/recording-templates/${templateId}`);
}

export type RecordingTemplateDefaultOwner =
  RecordingTemplateDefaultsControllerFindEffectiveParams;

export async function listRecordingTemplateDefaults(
  api: APIRequestContext,
  scope: RecordingTemplatesControllerFindAllParams = { ownerType: "personal" },
): Promise<RecordingTemplateDefaultResponseDto[]> {
  const { data } = await generatedApi.recordingTemplateDefaultsControllerFindAll(
    scope,
    { api },
  );
  return data;
}

export async function getEffectiveRecordingTemplateId(
  api: APIRequestContext,
  owner: RecordingTemplateDefaultOwner,
): Promise<string> {
  const template =
    await generatedApi.recordingTemplateDefaultsControllerFindEffective(owner, {
      api,
    });
  return template.id;
}

export function requestRecordingTemplateDefaults(
  api: APIRequestContext,
  scope: RecordingTemplatesControllerFindAllParams = { ownerType: "personal" },
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.get(`${apiURL}/api/recording-template-defaults`, {
    params: scope,
  });
}

export function requestEffectiveRecordingTemplate(
  api: APIRequestContext,
  owner: RecordingTemplateDefaultOwner,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.get(`${apiURL}/api/recording-template-defaults/effective`, {
    params: owner,
  });
}

export function requestRecordingTemplateDefaultChange(
  api: APIRequestContext,
  change: SetRecordingTemplateDefaultDto,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.put(`${apiURL}/api/recording-template-defaults`, { data: change });
}

export function requestRecordingTemplateDefaultClear(
  api: APIRequestContext,
  owner: RecordingTemplateDefaultOwner,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.delete(`${apiURL}/api/recording-template-defaults`, {
    params: owner,
  });
}

export function setRecordingTemplateDefault(
  api: APIRequestContext,
  change: SetRecordingTemplateDefaultDto,
): Promise<void> {
  return generatedApi.recordingTemplateDefaultsControllerSet(change, { api });
}
