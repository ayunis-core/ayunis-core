import { ConfigService } from '@nestjs/config';
import { Injectable } from '@nestjs/common';
import {
  ModelArchivedError,
  ModelNotConfiguredError,
} from 'src/domain/models/application/models.errors';
import { ModelProviderInfoRegistry } from 'src/domain/models/application/registry/model-provider-info.registry';
import type { Model } from 'src/domain/models/domain/model.entity';
import { EmbeddingModel } from 'src/domain/models/domain/models/embedding.model';
import { GetAvailableProvidersQuery } from 'src/domain/rag/embeddings/application/use-cases/get-available-providers/get-available-providers.query';
import { GetAvailableProvidersUseCase } from 'src/domain/rag/embeddings/application/use-cases/get-available-providers/get-available-providers.use-case';

@Injectable()
export class ModelConfigurationService {
  constructor(
    private readonly configService: ConfigService,
    private readonly modelProviderInfoRegistry: ModelProviderInfoRegistry,
    private readonly getAvailableEmbeddingsProviders: GetAvailableProvidersUseCase,
  ) {}

  isConfiguredAndActive(model: Model): boolean {
    return !model.isArchived && this.hasProviderConfiguration(model);
  }

  assertConfiguredAndActive(model: Model): void {
    if (model.isArchived) {
      throw new ModelArchivedError(model.id);
    }
    if (!this.hasProviderConfiguration(model)) {
      throw new ModelNotConfiguredError(model.id);
    }
  }

  private hasProviderConfiguration(model: Model): boolean {
    // Embeddings handlers have their own configuration: Ayunis embeds
    // through ayunis-inference, not the chat models' endpoint.
    if (model instanceof EmbeddingModel) {
      return this.getAvailableEmbeddingsProviders
        .execute(new GetAvailableProvidersQuery())
        .includes(model.provider);
    }
    const configKey = this.modelProviderInfoRegistry.getConfigKey(
      model.provider,
    );
    if (!configKey) {
      return false;
    }
    const configuration = this.configService.get<string>(configKey);
    return typeof configuration === 'string' && configuration.trim() !== '';
  }
}
