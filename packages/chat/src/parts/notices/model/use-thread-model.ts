import {
  findThreadModel,
  useComposerModels,
  useThread,
} from '#/engine/index.ts';

/**
 * The model the thread runs on, and whether it was withdrawn: the session's
 * models loaded without it.
 */
export function useThreadModel() {
  const thread = useThread();
  const models = useComposerModels();
  if (thread.kind !== 'thread') return { model: undefined, unavailable: false };
  const model = findThreadModel(models.models, thread.thread);
  return {
    model,
    unavailable: Boolean(
      thread.thread.permittedModelId && models.loaded && !model,
    ),
  };
}
