import type { UUID } from 'crypto';
import type { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { UsageConstants } from 'src/domain/usage/domain/value-objects/usage.constants';

export class GetModelDistributionQuery {
  public readonly organizationId: UUID;
  public readonly startDate?: Date;
  public readonly endDate?: Date;
  public readonly maxModels: number;
  public readonly provider?: ModelProvider;
  public readonly modelName?: string;

  constructor(params: {
    organizationId: UUID;
    startDate?: Date;
    endDate?: Date;
    maxModels?: number;
    provider?: ModelProvider;
    modelName?: string;
  }) {
    this.organizationId = params.organizationId;
    this.startDate = params.startDate;
    this.endDate = params.endDate;
    this.maxModels = params.maxModels ?? UsageConstants.MAX_MODELS;
    this.provider = params.provider;
    this.modelName = params.modelName;
  }
}
