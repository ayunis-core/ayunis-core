import type { UUID } from 'crypto';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { Model } from 'src/domain/models/domain/model.entity';
import { ModelType } from 'src/domain/models/domain/value-objects/model-type.enum';

export const SUPPORTED_IMAGE_GENERATION_PROVIDERS: ModelProvider[] = [
  ModelProvider.AZURE,
];

export class ImageGenerationModel extends Model {
  /** Cost per million input tokens in EUR */
  public readonly inputTokenCost?: number;
  /** Cost per million output tokens in EUR */
  public readonly outputTokenCost?: number;

  constructor(params: {
    id?: UUID;
    name: string;
    provider: ModelProvider;
    createdAt?: Date;
    updatedAt?: Date;
    displayName: string;
    isArchived: boolean;
    inputTokenCost?: number;
    outputTokenCost?: number;
  }) {
    super({ ...params, type: ModelType.IMAGE_GENERATION });
    this.inputTokenCost = params.inputTokenCost;
    this.outputTokenCost = params.outputTokenCost;
  }
}
