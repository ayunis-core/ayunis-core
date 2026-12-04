import type { UUID } from 'crypto';
import type { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';

export class GetProviderUsageQuery {
  public readonly organizationId: UUID;
  public readonly startDate?: Date;
  public readonly endDate?: Date;
  public readonly includeTimeSeriesData: boolean;
  public readonly provider?: ModelProvider;
  public readonly modelName?: string;

  constructor(params: {
    organizationId: UUID;
    startDate?: Date;
    endDate?: Date;
    includeTimeSeriesData?: boolean;
    provider?: ModelProvider;
    modelName?: string;
  }) {
    this.organizationId = params.organizationId;
    this.startDate = params.startDate;
    this.endDate = params.endDate;
    this.includeTimeSeriesData = params.includeTimeSeriesData ?? true;
    this.provider = params.provider;
    this.modelName = params.modelName;
  }
}
