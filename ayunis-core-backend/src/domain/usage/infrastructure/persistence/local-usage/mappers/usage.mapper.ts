import { Injectable } from '@nestjs/common';
import { Usage } from 'src/domain/usage/domain/usage.entity';
import type { Consumption } from 'src/domain/usage/domain/consumptions/consumption';
import { AudioConsumption } from 'src/domain/usage/domain/consumptions/audio-consumption';
import { PageConsumption } from 'src/domain/usage/domain/consumptions/page-consumption';
import {
  TokenConsumption,
  TokenRate,
} from 'src/domain/usage/domain/consumptions/token-consumption';
import {
  ApiKeyAttribution,
  Attribution,
  AttributionType,
  OrganizationAttribution,
  UserAttribution,
} from 'src/domain/usage/domain/value-objects/attribution';
import { Charge } from 'src/domain/usage/domain/value-objects/charge';
import { ProviderModel } from 'src/domain/usage/domain/value-objects/provider-model';
import {
  AudioUsageRecord,
  PageUsageRecord,
  TokenUsageRecord,
  UsageRecord,
} from 'src/domain/usage/infrastructure/persistence/local-usage/schema/usage.record';

@Injectable()
export class UsageMapper {
  toRecord(usage: Usage): UsageRecord {
    const record = this.consumptionToRecord(usage.consumption);
    record.id = usage.id;
    record.organizationId = usage.organizationId;
    record.attributionType = usage.attribution.type;
    record.userId =
      usage.attribution instanceof UserAttribution
        ? usage.attribution.userId
        : null;
    record.apiKeyId =
      usage.attribution instanceof ApiKeyAttribution
        ? usage.attribution.apiKeyId
        : null;
    record.category = usage.category;
    record.provider = usage.consumption.providerModel.provider;
    record.modelName = usage.consumption.providerModel.modelName;
    record.cost = usage.charge?.eur ?? null;
    record.creditsConsumed = usage.charge?.credits ?? null;
    record.requestId = usage.requestId;
    record.createdAt = usage.createdAt;
    return record;
  }

  toDomain(record: UsageRecord): Usage {
    if (record.organizationId === null) {
      throw new Error(
        `Usage entry ${record.id} belongs to a deleted organization`,
      );
    }
    return new Usage({
      id: record.id,
      organizationId: record.organizationId,
      attribution: this.attributionToDomain(record),
      category: record.category,
      consumption: this.consumptionToDomain(record),
      charge:
        record.cost === null
          ? null
          : new Charge(record.cost, record.creditsConsumed),
      requestId: record.requestId,
      createdAt: record.createdAt,
    });
  }

  toDomainArray(records: UsageRecord[]): Usage[] {
    return records.map((record) => this.toDomain(record));
  }

  private consumptionToRecord(consumption: Consumption): UsageRecord {
    if (consumption instanceof TokenConsumption) {
      const record = new TokenUsageRecord();
      record.inputTokens = consumption.inputTokens;
      record.outputTokens = consumption.outputTokens;
      record.totalTokens = consumption.totalTokens;
      record.eurPerMillionInputTokens =
        consumption.rate?.eurPerMillionInputTokens ?? null;
      record.eurPerMillionOutputTokens =
        consumption.rate?.eurPerMillionOutputTokens ?? null;
      return record;
    }
    if (consumption instanceof AudioConsumption) {
      const record = new AudioUsageRecord();
      record.audioSeconds = consumption.seconds;
      record.eurPerAudioMinute = consumption.eurPerMinute;
      return record;
    }
    if (consumption instanceof PageConsumption) {
      const record = new PageUsageRecord();
      record.pages = consumption.pages;
      record.eurPerPage = consumption.eurPerPage;
      return record;
    }
    throw new Error(`Unknown consumption kind: ${consumption.kind}`);
  }

  private consumptionToDomain(record: UsageRecord): Consumption {
    const providerModel = new ProviderModel(record.provider, record.modelName);
    if (record instanceof TokenUsageRecord) {
      return new TokenConsumption({
        providerModel,
        inputTokens: record.inputTokens,
        outputTokens: record.outputTokens,
        rate:
          record.eurPerMillionInputTokens === null ||
          record.eurPerMillionOutputTokens === null
            ? null
            : new TokenRate(
                record.eurPerMillionInputTokens,
                record.eurPerMillionOutputTokens,
              ),
      });
    }
    if (record instanceof AudioUsageRecord) {
      return new AudioConsumption({
        providerModel,
        seconds: record.audioSeconds,
        eurPerMinute: record.eurPerAudioMinute,
      });
    }
    if (record instanceof PageUsageRecord) {
      return new PageConsumption({
        providerModel,
        pages: record.pages,
        eurPerPage: record.eurPerPage,
      });
    }
    throw new Error(`Unknown usage record type for usage ${record.id}`);
  }

  private attributionToDomain(record: UsageRecord): Attribution {
    switch (record.attributionType) {
      case AttributionType.USER:
        return new UserAttribution(record.userId);
      case AttributionType.API_KEY:
        return new ApiKeyAttribution(record.apiKeyId);
      case AttributionType.ORGANIZATION:
        return new OrganizationAttribution();
    }
  }
}
