import type { APIRequestContext } from '@playwright/test';
import { config } from '../../config';
import type { OnboardingStageResponseDto } from '../generated/ayunisCoreAPI.schemas';
import { generatedApi } from './generated-api';

export async function dismissWelcomeVideo(
  api: APIRequestContext,
): Promise<void> {
  await generatedApi.onboardingControllerMarkWelcomeVideoSeen({ api });
}

const ONBOARDED_INSTRUCTIONS = 'E2E test user. Answer briefly.';

/**
 * Test users are established users: the welcome video is dismissed and the
 * profile is saved as personal instructions, so no onboarding welcome covers
 * the app while the model has no memory access.
 */
export async function skipOnboarding(api: APIRequestContext): Promise<void> {
  await dismissWelcomeVideo(api);
  await generatedApi.chatSettingsControllerUpsertSystemPrompt(
    { systemPrompt: ONBOARDED_INSTRUCTIONS },
    { api },
  );
}

export async function dismissWelcomeVideoFromBrowserContext(
  api: APIRequestContext,
): Promise<void> {
  const response = await api.post(
    `${config.apiURL}/api/onboarding/welcome-video-seen`,
  );
  if (!response.ok()) {
    throw new Error(
      `Failed to dismiss welcome video (HTTP ${response.status()})`,
    );
  }
}

export async function getOnboardingStage(
  api: APIRequestContext,
  apiURL = config.apiURL,
): Promise<OnboardingStageResponseDto> {
  const response = await api.get(`${apiURL}/api/onboarding/stage`);
  if (!response.ok()) {
    throw new Error(
      `Failed to read the onboarding stage (HTTP ${response.status()})`,
    );
  }
  return (await response.json()) as OnboardingStageResponseDto;
}

// Raw request for asserting the status of a completion that may be refused.
export function requestOrgSetupCompletion(
  api: APIRequestContext,
  memoryEnabled: boolean,
) {
  return api.post(`${config.apiURL}/api/onboarding/org-setup`, {
    data: { memoryEnabled },
  });
}
