import type { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';

/**
 * The provider and model name a usage entry consumed. Stored by value so the
 * entry stays intact when the model is removed from the catalog.
 */
export class ProviderModel {
  constructor(
    public readonly provider: ModelProvider,
    public readonly modelName: string,
  ) {}
}
