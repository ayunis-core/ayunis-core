import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import type { ProviderModel } from './value-objects/provider-model';

export class Usage {
  public readonly id: UUID;
  public readonly userId: UUID | null;
  public readonly apiKeyId: UUID | null;
  public readonly organizationId: UUID;
  public readonly providerModel: ProviderModel;
  public readonly inputTokens: number;
  public readonly outputTokens: number;
  public readonly totalTokens: number;
  /** Cost in EUR */
  public readonly cost?: number;
  public readonly creditsConsumed?: number;
  public readonly requestId: UUID;
  public readonly createdAt: Date;

  constructor(params: {
    id?: UUID;
    userId: UUID | null;
    apiKeyId?: UUID | null;
    organizationId: UUID;
    providerModel: ProviderModel;
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    cost?: number;
    creditsConsumed?: number;
    requestId: UUID;
    createdAt?: Date;
  }) {
    this.id = params.id ?? randomUUID();
    this.userId = params.userId;
    this.apiKeyId = params.apiKeyId ?? null;
    this.organizationId = params.organizationId;
    this.providerModel = params.providerModel;
    this.inputTokens = params.inputTokens;
    this.outputTokens = params.outputTokens;
    this.totalTokens = params.totalTokens;
    this.cost = params.cost;
    this.creditsConsumed = params.creditsConsumed;
    this.requestId = params.requestId;
    this.createdAt = params.createdAt ?? new Date();
  }
}
