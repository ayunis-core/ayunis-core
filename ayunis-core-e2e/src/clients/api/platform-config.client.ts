import type { APIRequestContext } from "@playwright/test";
import { generatedApi } from "./generated-api";

export const ONE_HOUR_MS = 60 * 60 * 1000;

export async function getRecordingFairUseLimit(
  api: APIRequestContext,
): Promise<{ limit: number; windowMs: number }> {
  const { recordings } =
    await generatedApi.superAdminPlatformConfigControllerGetFairUseLimits({
      api,
    });
  return recordings;
}

export async function setRecordingFairUseLimit(
  api: APIRequestContext,
  limit: number,
  windowMs = ONE_HOUR_MS,
): Promise<void> {
  await generatedApi.superAdminPlatformConfigControllerSetRecordingFairUseLimit(
    { limit, windowMs },
    { api },
  );
}
