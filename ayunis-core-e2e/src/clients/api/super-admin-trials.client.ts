import type { APIRequestContext } from '@playwright/test';
import type {
  SuperAdminTrialResponseDto,
  UpdateTrialRequestDto,
} from '../generated/ayunisCoreAPI.schemas';
import { generatedApi } from './generated-api';

export function createSuperAdminTrial(
  api: APIRequestContext,
  orgId: string,
  creditAllowance: number,
): Promise<SuperAdminTrialResponseDto> {
  return generatedApi.superAdminTrialsControllerCreateTrial(
    { orgId, creditAllowance },
    { api },
  );
}

export function updateSuperAdminTrial(
  api: APIRequestContext,
  orgId: string,
  data: UpdateTrialRequestDto,
): Promise<SuperAdminTrialResponseDto> {
  return generatedApi.superAdminTrialsControllerUpdateTrial(orgId, data, {
    api,
  });
}
