import type { APIRequestContext, APIResponse } from '@playwright/test';
import { config } from '../../config';
import type { SkillResponseDto } from '../generated/ayunisCoreAPI.schemas';
import { generatedApi } from './generated-api';

export function createPersonalSkill(
  api: APIRequestContext,
  name: string,
): Promise<SkillResponseDto> {
  return generatedApi.skillsControllerCreate(
    {
      ownerType: 'personal',
      name,
      shortDescription: 'Drafts replies to recurring citizen requests',
      instructions: 'Draft a short, friendly reply to the citizen request.',
    },
    { api },
  );
}

export function createOrgSkill(
  api: APIRequestContext,
  name: string,
): Promise<SkillResponseDto> {
  return generatedApi.skillsControllerCreate(
    {
      ownerType: 'org',
      name,
      shortDescription: 'Searches the council decisions',
      instructions: 'Search the council minutes for the decision asked about.',
    },
    { api },
  );
}

export function getSkill(
  api: APIRequestContext,
  skillId: string,
): Promise<SkillResponseDto> {
  return generatedApi.skillsControllerFindOne(skillId, { api });
}

/** Saves the skill's text as it is with the given remote environment. */
export function requestSkillEnvironmentChange(
  api: APIRequestContext,
  skill: SkillResponseDto,
  requiredEnvironmentId: string | null,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.put(`${apiURL}/api/skills/${skill.id}`, {
    data: {
      name: skill.name,
      shortDescription: skill.shortDescription,
      instructions: skill.instructions,
      requiredEnvironmentId,
    },
  });
}
