import type { APIRequestContext, APIResponse } from "@playwright/test";
import { config } from "../../config";
import type {
  EnvironmentResponseDto,
  EnvironmentWithSetupTokenResponseDto,
} from "../generated/ayunisCoreAPI.schemas";
import { generatedApi } from "./generated-api";

export function createEnvironment(
  api: APIRequestContext,
  name: string,
): Promise<EnvironmentWithSetupTokenResponseDto> {
  return generatedApi.environmentsControllerCreate({ name }, { api });
}

export function getEnvironment(
  api: APIRequestContext,
  environmentId: string,
): Promise<EnvironmentResponseDto> {
  return generatedApi.environmentsControllerGet(environmentId, { api });
}

export function requestEnvironment(
  api: APIRequestContext,
  environmentId: string,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.get(`${apiURL}/api/environments/${environmentId}`);
}

export function requestEnvironments(
  api: APIRequestContext,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.get(`${apiURL}/api/environments`);
}

/**
 * Raw responses of every environment admin route, for asserting the status a
 * principal gets: list, create, get, update, new setup token, disconnect,
 * delete.
 */
export function requestEnvironmentRoutes(
  api: APIRequestContext,
  environmentId: string,
  apiURL = config.apiURL,
): Promise<APIResponse[]> {
  const base = `${apiURL}/api/environments`;
  return Promise.all([
    api.get(base),
    api.post(base, { data: { name: `Probe ${Date.now()}` } }),
    api.get(`${base}/${environmentId}`),
    api.patch(`${base}/${environmentId}`, { data: { name: "Taken over" } }),
    api.post(`${base}/${environmentId}/setup-token`),
    api.post(`${base}/${environmentId}/disconnect`),
    api.delete(`${base}/${environmentId}`),
  ]);
}
