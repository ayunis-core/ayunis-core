import type { APIRequestContext, APIResponse } from "@playwright/test";
import { config } from "../../config";
import type {
  CreateRecordingTemplateDto,
  RecordingTemplateResponseDto,
  RecordingTemplatesControllerFindAllParams,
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
