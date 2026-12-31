import { Injectable, Logger } from '@nestjs/common';
import type { Model } from 'src/domain/models/domain/model.entity';
import {
  ImageGenerationModel,
  SUPPORTED_IMAGE_GENERATION_PROVIDERS,
} from 'src/domain/models/domain/models/image-generation.model';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { ModelType } from 'src/domain/models/domain/value-objects/model-type.enum';
import type { PermittedModel } from 'src/domain/models/domain/permitted-model.entity';
import {
  assertSingularModelIsFree,
  singularModelType,
} from 'src/domain/models/domain/permitted-model-rules';
import { PermittedModelsRepository } from 'src/domain/models/application/ports/permitted-models.repository.port';
import { ImageGenerationModelProviderNotSupportedError } from 'src/domain/models/application/models.errors';

@Injectable()
export class ModelPolicyService {
  private readonly logger = new Logger(ModelPolicyService.name);

  constructor(
    private readonly permittedModelsRepository: PermittedModelsRepository,
  ) {}

  assertSupported(model: Model): void {
    if (model instanceof ImageGenerationModel) {
      this.assertSupportedImageGenerationProvider(model.provider);
    }
  }

  assertSupportedImageGenerationProvider(provider: ModelProvider): void {
    if (!SUPPORTED_IMAGE_GENERATION_PROVIDERS.includes(provider)) {
      this.logger.warn(
        { provider },
        'Unsupported provider for image generation',
      );
      throw new ImageGenerationModelProviderNotSupportedError(provider);
    }
  }

  /** Loads the org's current permit only for a candidate whose type is limited. */
  async assertSingleModelPerOrg(candidate: PermittedModel): Promise<void> {
    const type = singularModelType(candidate);
    if (!type) return;
    const existing =
      type === ModelType.EMBEDDING
        ? await this.permittedModelsRepository.findOneEmbedding(candidate.orgId)
        : await this.permittedModelsRepository.findOneImageGeneration(
            candidate.orgId,
          );
    assertSingularModelIsFree(type, candidate, existing);
  }
}
