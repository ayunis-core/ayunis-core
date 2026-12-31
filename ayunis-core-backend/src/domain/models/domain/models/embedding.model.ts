import type { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { Model } from 'src/domain/models/domain/model.entity';
import { ModelType } from 'src/domain/models/domain/value-objects/model-type.enum';
import type { UUID } from 'crypto';
import type { EmbeddingDimensions } from 'src/domain/models/domain/value-objects/embedding-dimensions.enum';

export type EmbeddingModelVectorField = 'name' | 'dimensions';

export class EmbeddingModel extends Model {
  public readonly dimensions: EmbeddingDimensions;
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
    dimensions: EmbeddingDimensions;
    inputTokenCost?: number;
    outputTokenCost?: number;
  }) {
    super({ ...params, type: ModelType.EMBEDDING });
    this.dimensions = params.dimensions;
    this.inputTokenCost = params.inputTokenCost;
    this.outputTokenCost = params.outputTokenCost;
  }

  /**
   * The changed fields that make stored vectors unusable, because they would
   * come from a different model. A provider change reaches the same model
   * another way, so it isn't one of them.
   */
  changedVectorFields(
    changes: Pick<EmbeddingModel, EmbeddingModelVectorField>,
  ): EmbeddingModelVectorField[] {
    const fields: EmbeddingModelVectorField[] = ['name', 'dimensions'];
    return fields.filter((field) => changes[field] !== this[field]);
  }
}
