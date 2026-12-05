import type { APIRequestContext } from "@playwright/test";
import { config } from "../../config";
import { generatedApi } from "./generated-api";

export function readCategoryUsage(api: APIRequestContext) {
  return generatedApi.usageControllerGetCategoryUsage(undefined, { api });
}

export function readSuperAdminCategoryUsage(
  api: APIRequestContext,
  orgId: string,
) {
  return generatedApi.superAdminUsageControllerGetCategoryUsage(
    orgId,
    undefined,
    { api },
  );
}

export function requestSuperAdminUsage(
  api: APIRequestContext,
  orgId: string,
  report: "categories" | "models" | "providers/chart",
) {
  return api.get(`${config.apiURL}/api/super-admin/usage/${orgId}/${report}`);
}

/** The org-admin model and provider reports that were removed. */
export function requestOrgModelUsage(
  api: APIRequestContext,
  report: "models" | "providers/chart",
) {
  return api.get(`${config.apiURL}/api/usage/${report}`);
}
