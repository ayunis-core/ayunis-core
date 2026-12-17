import type { APIRequestContext, APIResponse } from '@playwright/test';
import type {
  ArtifactDataResponseDto,
  ArtifactResponseDto,
} from '../generated/ayunisCoreAPI.schemas';
import { generatedApi } from './generated-api';
import { config } from '../../config';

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

export function getDeckImageResponse(
  api: APIRequestContext,
  artifactId: string,
  name: string,
): Promise<APIResponse> {
  return api.get(`${config.apiURL}/api/artifacts/${artifactId}/images/${name}`);
}

export function getArtifact(
  api: APIRequestContext,
  artifactId: string,
): Promise<ArtifactResponseDto> {
  return generatedApi.artifactsControllerFindOne(artifactId, { api });
}

export interface DeckSlide {
  id: string;
  code: string;
}

/** The slides of one stored version of a deck. */
export function deckSlides(
  artifact: ArtifactResponseDto,
  versionNumber = artifact.currentVersionNumber,
): DeckSlide[] {
  const version = artifact.versions?.find(
    (candidate) => candidate.versionNumber === versionNumber,
  );
  if (!version) throw new Error(`Deck has no version ${versionNumber}`);
  return (JSON.parse(version.content) as { slides: DeckSlide[] }).slides;
}
