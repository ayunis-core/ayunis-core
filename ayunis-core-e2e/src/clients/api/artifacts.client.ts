import type { APIRequestContext } from '@playwright/test';
import type {
  ArtifactDataResponseDto,
  ArtifactResponseDto,
} from '../generated/ayunisCoreAPI.schemas';
import { generatedApi } from './generated-api';

export function listThreadArtifacts(
  api: APIRequestContext,
  threadId: string,
): Promise<ArtifactResponseDto[]> {
  return generatedApi.artifactsControllerFindByThread(threadId, { api });
}

export function getArtifactData(
  api: APIRequestContext,
  artifactId: string,
): Promise<ArtifactDataResponseDto> {
  return generatedApi.artifactsControllerFindData(artifactId, undefined, {
    api,
  });
}
