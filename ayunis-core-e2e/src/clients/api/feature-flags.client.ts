import { request as apiRequest } from '@playwright/test';
import type { APIRequestContext, APIResponse } from '@playwright/test';
import { config } from '../../config';
import type { SettableFeatureFlag } from '../generated/ayunisCoreAPI.schemas';
import { login } from './auth.client';
import { generatedApi } from './generated-api';

/**
 * The seeded super admin, signed in to the backend at `apiURL`: server
 * config, and so whether a flag can be set, differs per backend.
 */
export async function createSuperAdminApiFor(
  apiURL: string,
): Promise<APIRequestContext> {
  const api = await apiRequest.newContext({ baseURL: apiURL });
  await login(api, 'admin@demo.local', 'admin');
  return api;
}

export async function setPlatformFeatureFlag(
  superAdminApi: APIRequestContext,
  flag: SettableFeatureFlag,
  enabled: boolean | null,
): Promise<void> {
  await generatedApi.superAdminFeatureFlagsControllerSetPlatformFeatureFlag(
    flag,
    { enabled },
    { api: superAdminApi },
  );
}

export function requestPlatformFeatureFlags(
  api: APIRequestContext,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.get(`${apiURL}/api/super-admin/feature-flags`);
}

export function requestPlatformFeatureFlagChange(
  api: APIRequestContext,
  flag: SettableFeatureFlag,
  enabled: boolean | null,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.put(`${apiURL}/api/super-admin/feature-flags/${flag}`, {
    data: { enabled },
  });
}

export async function setOrgFeatureFlag(
  superAdminApi: APIRequestContext,
  orgId: string,
  flag: SettableFeatureFlag,
  enabled: boolean | null,
): Promise<void> {
  await generatedApi.superAdminOrgFeatureFlagsControllerSetOrgFeatureFlag(
    orgId,
    flag,
    { enabled },
    { api: superAdminApi },
  );
}

export function requestOrgFeatureFlags(
  api: APIRequestContext,
  orgId: string,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.get(`${apiURL}/api/super-admin/orgs/${orgId}/feature-flags`);
}

export function requestOrgFeatureFlagChange(
  api: APIRequestContext,
  orgId: string,
  flag: SettableFeatureFlag,
  enabled: boolean | null,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.put(
    `${apiURL}/api/super-admin/orgs/${orgId}/feature-flags/${flag}`,
    { data: { enabled } },
  );
}
