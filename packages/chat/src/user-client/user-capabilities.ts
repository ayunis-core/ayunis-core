import {
  appControllerFeatureToggles,
  authenticationControllerMe,
  modelsControllerGetPermittedLanguageModels,
  modelsControllerIsEmbeddingModelEnabled,
} from '@ayunis/api-client/endpoints';
import { SurfaceScope } from '@ayunis/api-client/schemas';
import type { ChatCapabilities } from '#/engine/client/chat-client.ts';

function fulfilled<T>(result: PromiseSettledResult<T>): T | undefined {
  return result.status === 'fulfilled' ? result.value : undefined;
}

/**
 * What the signed-in session may use, from what the backend returns: a
 * token's surface scopes (none for a browser session, which may use
 * everything the user may), the feature toggles, the permitted models and
 * the embedding model. Without the scopes nothing is known and the request
 * fails; another source that fails withholds only what it decides.
 */
export async function userCapabilities(
  signal?: AbortSignal,
): Promise<ChatCapabilities> {
  const [me, toggles, models, embedding] = await Promise.all([
    authenticationControllerMe(signal),
    Promise.allSettled([appControllerFeatureToggles(signal)]),
    Promise.allSettled([modelsControllerGetPermittedLanguageModels(signal)]),
    Promise.allSettled([modelsControllerIsEmbeddingModelEnabled(signal)]),
  ]);
  const granted = (scope: SurfaceScope) =>
    me.scopes.length === 0 || me.scopes.includes(scope);
  const featureToggles = fulfilled(toggles[0]);
  return {
    documentUploads:
      granted(SurfaceScope.uploads) &&
      fulfilled(embedding[0])?.isEmbeddingModelEnabled === true,
    voice: granted(SurfaceScope.voice) && featureToggles?.voiceEnabled === true,
    readAloud:
      granted(SurfaceScope.voice) && featureToggles?.readAloudEnabled === true,
    modelChoice: (fulfilled(models[0])?.length ?? 0) > 1,
  };
}
