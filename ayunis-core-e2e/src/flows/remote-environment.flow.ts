import type { APIRequestContext } from "@playwright/test";
import { config } from "../config";
import { expect } from "../fixtures/test";
import {
  createEnvironment,
  requestEnvironment,
} from "../clients/api/environments.client";
import {
  startRunnerContainer,
  type RunnerContainer,
  type RunnerOptions,
} from "../clients/environment-runner-container.client";
import type { EnvironmentResponseDto } from "../clients/generated/ayunisCoreAPI.schemas";

export interface ConnectedEnvironment {
  readonly environment: EnvironmentResponseDto;
  readonly runner: RunnerContainer;
}

/**
 * Creates an environment and connects a real runner container to the backend
 * at `apiURL` with its setup token, waiting until the environment is online
 * there. Remove the runner when the test ends.
 */
export async function connectEnvironment(
  api: APIRequestContext,
  name: string,
  apiURL = config.apiURL,
  options: RunnerOptions = {},
): Promise<ConnectedEnvironment> {
  const { environment, setupToken } = await createEnvironment(api, name);
  const runner = await startRunnerContainer(setupToken, apiURL, options);
  try {
    await expect
      .poll(
        async () => {
          const response = await requestEnvironment(
            api,
            environment.id,
            apiURL,
          );
          return ((await response.json()) as EnvironmentResponseDto).online;
        },
        { timeout: 60_000 },
      )
      .toBe(true);
  } catch (error) {
    console.error(await runner.logs());
    await runner.remove();
    throw error;
  }
  return { environment, runner };
}
