import type { ModelWithConfigResponseDto } from '@ayunis/api-client/schemas';

export interface WelcomeModelChanges {
  /** Catalog model ids to permit. */
  readonly enable: string[];
  /** Permitted model ids to remove; never the org's default, which cannot be removed. */
  readonly disable: string[];
}

/** What the org setup has to change so exactly the picked models are available. */
export function welcomeModelChanges(
  models: readonly ModelWithConfigResponseDto[],
  picked: readonly string[],
): WelcomeModelChanges {
  const wanted = new Set(picked);
  return {
    enable: models
      .filter((model) => !model.isPermitted && wanted.has(model.modelId))
      .map((model) => model.modelId),
    disable: models
      .filter((model) => model.isPermitted && !model.isDefault)
      .filter((model) => !wanted.has(model.modelId))
      .flatMap((model) => model.permittedModelId ?? []),
  };
}
