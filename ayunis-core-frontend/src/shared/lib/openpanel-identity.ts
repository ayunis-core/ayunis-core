import {
  clearOpenPanelIdentity as clearIdentity,
  identifyOpenPanelUser as identifyUser,
  setOpenPanelOnboardingStage as setOnboardingStage,
  type OpenPanelIdentityProperties,
  type OpenPanelUser,
} from '@ayunis/analytics/openpanel';
import { openPanel } from './openpanel';

export function identifyOpenPanelUser(user: OpenPanelUser): void {
  identifyUser(openPanel, user);
}

export function clearOpenPanelIdentity(): void {
  clearIdentity(openPanel);
}

export function setOpenPanelOnboardingStage(
  userId: string,
  stage: OpenPanelIdentityProperties['onboarding_stage'],
): void {
  setOnboardingStage(openPanel, userId, stage);
}
