import type { UUID } from 'crypto';
import type { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { Model } from 'src/domain/models/domain/model.entity';
import { ModelType } from 'src/domain/models/domain/value-objects/model-type.enum';

export class OcrModel extends Model {
  constructor(params: {
    id?: UUID;
    name: string;
    provider: ModelProvider;
    createdAt?: Date;
    updatedAt?: Date;
    displayName: string;
    isArchived: boolean;
  }) {
    super({ ...params, type: ModelType.OCR });
  }
}
