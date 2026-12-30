import type { PermittedLanguageModelResponseDto } from '@ayunis/api-client/schemas';
import {
  findThreadModel,
  useThreadSources,
  type ChatThreadSnapshot,
} from '#/engine/index.ts';
import { getModeValue } from '#/features/model-presentation/index.ts';
import {
  useComposerEnvironment,
  useComposerModels,
  type ComposerFeatures,
  type ComposerModelControl,
  type ComposerModels,
} from '#/widgets/composer/index.ts';

const NO_SOURCES: NonNullable<ChatThreadSnapshot['sources']> = [];

function ignoreModelChange() {
  return undefined;
}

function lockedModelControl(
  models: ComposerModels,
  thread: ChatThreadSnapshot,
  model: PermittedLanguageModelResponseDto | undefined,
): ComposerModelControl {
  const value = thread.mode
    ? getModeValue(thread.mode)
    : (model?.id ?? thread.permittedModelId);
  return {
    models: models.models,
    resolutions: models.resolutions,
    value,
    placeholder: models.placeholder,
    disabled: true,
    locked: true,
    onChange: ignoreModelChange,
  };
}

/**
 * The composer of an existing chat: its model and anonymous mode are fixed,
 * files upload straight to the thread. A message sent while one is still
 * processing waits for it instead of blocking Send.
 */
export function useThreadComposer(thread: ChatThreadSnapshot) {
  const models = useComposerModels();
  const environment = useComposerEnvironment();
  const model = findThreadModel(models.models, thread);
  const files = useThreadSources(thread.id, thread.sources ?? NO_SOURCES);
  const features: ComposerFeatures = {
    model: lockedModelControl(models, thread, model),
    anonymous: { isAnonymous: Boolean(thread.isAnonymous), disabled: true },
    sources: files.sources,
    removeSource: files.remove,
    uploadFiles: environment.documents ? files.upload : undefined,
    imageAttachments: Boolean(model?.canVision),
    voice: environment.voice,
    sendDisabled: files.uploading || environment.academyGated,
  };
  return {
    features,
    unavailable: Boolean(thread.permittedModelId && models.loaded && !model),
  };
}
