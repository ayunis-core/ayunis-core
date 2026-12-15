import type { APIRequestContext, APIResponse } from "@playwright/test";
import { config } from "../../config";
import type {
  OrgCertificateStatusResponseDto,
  AcademyAccessControllerExportOrgCertificatesParams,
  ImportOrgExternalTrainingDto,
} from "../generated/ayunisCoreAPI.schemas";
import { generatedApi } from "./generated-api";

export async function findOrgCertificateByEmail(
  api: APIRequestContext,
  email: string,
): Promise<OrgCertificateStatusResponseDto> {
  const page = await generatedApi.academyAccessControllerListOrgCertificates(
    { search: email },
    { api },
  );
  const entry = page.data.find((candidate) => candidate.email === email);
  if (!entry) throw new Error(`No certificate overview entry for ${email}`);
  return entry;
}

// Raw responses so specs can assert the denied statuses; the generated client
// throws on non-2xx.
export function requestCertificateOverviewExport(
  api: APIRequestContext,
  params?: AcademyAccessControllerExportOrgCertificatesParams,
): Promise<APIResponse> {
  return api.get(
    `${config.apiURL}/api/academy-access/org-certificates/export.csv`,
    { params },
  );
}

export function requestMemberCertificate(
  api: APIRequestContext,
  userId: string,
): Promise<APIResponse> {
  return api.get(
    `${config.apiURL}/api/academy-access/org-certificates/${userId}/certificate`,
  );
}

export async function requireAnnualAcademyCompletion(
  api: APIRequestContext,
): Promise<void> {
  await generatedApi.academyAccessControllerUpsertOrgSettings(
    { mode: "required_annually" },
    { api },
  );
}

const externalTrainingUrl = (userId: string) =>
  `${config.apiURL}/api/academy-access/org-certificates/${userId}/external-training`;

export function requestExternalTraining(
  api: APIRequestContext,
  userId: string,
): Promise<APIResponse> {
  return api.get(externalTrainingUrl(userId));
}

export function requestSetExternalTraining(
  api: APIRequestContext,
  userId: string,
  body: unknown,
): Promise<APIResponse> {
  return api.put(externalTrainingUrl(userId), { data: body });
}

export function requestRemoveExternalTraining(
  api: APIRequestContext,
  userId: string,
): Promise<APIResponse> {
  return api.delete(externalTrainingUrl(userId));
}

export function getExternalTraining(api: APIRequestContext, userId: string) {
  return generatedApi.orgMemberExternalTrainingControllerGetExternalTraining(
    userId,
    { api },
  );
}

export function requestImportExternalTraining(
  api: APIRequestContext,
  rows: ImportOrgExternalTrainingDto["rows"],
): Promise<APIResponse> {
  return api.post(`${config.apiURL}/api/academy-access/external-training-imports`, {
    data: { rows },
  });
}

/** A chat start: the smallest request the Academy gate guards. */
export function requestChatStart(
  api: APIRequestContext,
  modelId: string,
): Promise<APIResponse> {
  return api.post(`${config.apiURL}/api/threads`, {
    data: { modelId, isAnonymous: false },
  });
}
