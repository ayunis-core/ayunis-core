import { Injectable } from '@nestjs/common';
import { Usage } from 'src/domain/usage/domain/usage.entity';
import { ProviderModel } from 'src/domain/usage/domain/value-objects/provider-model';
import { UsageRecord } from 'src/domain/usage/infrastructure/persistence/local-usage/schema/usage.record';

@Injectable()
export class UsageMapper {
  toRecord(usage: Usage): UsageRecord {
    const record = new UsageRecord();
    record.id = usage.id;
    record.userId = usage.userId;
    record.apiKeyId = usage.apiKeyId;
    record.organizationId = usage.organizationId;
    record.provider = usage.providerModel.provider;
    record.modelName = usage.providerModel.modelName;
    record.inputTokens = usage.inputTokens;
    record.outputTokens = usage.outputTokens;
    record.totalTokens = usage.totalTokens;
    record.cost = usage.cost ?? null;
    record.creditsConsumed = usage.creditsConsumed ?? null;
    record.requestId = usage.requestId;
    record.createdAt = usage.createdAt;
    return record;
  }

  toDomain(record: UsageRecord): Usage {
    return new Usage({
      id: record.id,
      userId: record.userId,
      apiKeyId: record.apiKeyId,
      organizationId: record.organizationId,
      providerModel: new ProviderModel(record.provider, record.modelName),
      inputTokens: record.inputTokens,
      outputTokens: record.outputTokens,
      totalTokens: record.totalTokens,
      cost: record.cost ?? undefined,
      creditsConsumed: record.creditsConsumed ?? undefined,
      requestId: record.requestId,
      createdAt: record.createdAt,
    });
  }

  toDomainArray(records: UsageRecord[]): Usage[] {
    return records.map((record) => this.toDomain(record));
  }
}
