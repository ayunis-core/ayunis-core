import type { APIRequestContext } from "@playwright/test";
import { config } from "../../config";
import { generatedApi } from "./generated-api";

export function readModelDistribution(api: APIRequestContext) {
  return generatedApi.usageControllerGetModelDistribution(undefined, { api });
}

export function readProviderUsageChart(api: APIRequestContext) {
  return generatedApi.usageControllerGetProviderUsageChart(undefined, { api });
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

// Raw response so specs can assert a refused request; the generated client
// throws on non-2xx.
export function requestSuperAdminCategoryUsage(
  api: APIRequestContext,
  orgId: string,
) {
  return api.get(
    `${config.apiURL}/api/super-admin/usage/${orgId}/categories`,
  );
}
