import type { UUID } from 'crypto';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { AudioConsumption } from 'src/domain/usage/domain/consumptions/audio-consumption';
import { PageConsumption } from 'src/domain/usage/domain/consumptions/page-consumption';
import {
  TokenConsumption,
  TokenRate,
} from 'src/domain/usage/domain/consumptions/token-consumption';
import { Usage } from 'src/domain/usage/domain/usage.entity';
import {
  Attribution,
  AttributionType,
  UserAttribution,
} from 'src/domain/usage/domain/value-objects/attribution';
import { Charge } from 'src/domain/usage/domain/value-objects/charge';
import { ProviderModel } from 'src/domain/usage/domain/value-objects/provider-model';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import {
  AudioUsageRecord,
  PageUsageRecord,
  TokenUsageRecord,
} from 'src/domain/usage/infrastructure/persistence/local-usage/schema/usage.record';
import { UsageMapper } from './usage.mapper';

const orgId = '11111111-1111-4111-8111-111111111111' as UUID;
const userId = '22222222-2222-4222-8222-222222222222' as UUID;
const apiKeyId = '33333333-3333-4333-8333-333333333333' as UUID;
const mistral = new ProviderModel(ModelProvider.MISTRAL, 'mistral-large');

function usage(
  attribution: Attribution,
  consumption: TokenConsumption | AudioConsumption | PageConsumption,
  charge: Charge | null,
): Usage {
  return new Usage({
    organizationId: orgId,
    attribution,
    category: UsageCategory.DOCUMENT_PROCESSING,
    consumption,
    charge,
    requestId: '44444444-4444-4444-8444-444444444444',
    createdAt: new Date('2026-03-10T12:00:00.000Z'),
  });
}

describe('UsageMapper', () => {
  const mapper = new UsageMapper();

  it.each([
    [
      'priced tokens of a user',
      usage(
        Attribution.user(userId),
        new TokenConsumption({
          providerModel: mistral,
          inputTokens: 1200,
          outputTokens: 300,
          rate: new TokenRate(2, 6),
        }),
        new Charge(0.0042, 0.42),
      ),
      TokenUsageRecord,
    ],
    [
      'unpriced tokens of an API key',
      usage(
        Attribution.apiKey(apiKeyId),
        new TokenConsumption({
          providerModel: mistral,
          inputTokens: 10,
          outputTokens: 5,
          rate: null,
        }),
        null,
      ),
      TokenUsageRecord,
    ],
    [
      'audio of the organization without credits per euro',
      usage(
        Attribution.organization(),
        new AudioConsumption({
          providerModel: mistral,
          seconds: 92.5,
          eurPerMinute: 0.003,
        }),
        new Charge(0.004625, null),
      ),
      AudioUsageRecord,
    ],
    [
      'pages of a deleted user',
      usage(
        new UserAttribution(null),
        new PageConsumption({
          providerModel: mistral,
          pages: 12,
          eurPerPage: null,
        }),
        null,
      ),
      PageUsageRecord,
    ],
  ])(
    'stores %s as its kind and reads it back unchanged',
    (_name, entry, recordType) => {
      const record = mapper.toRecord(entry);

      expect(record).toBeInstanceOf(recordType);
      expect(mapper.toDomain(record)).toEqual(entry);
    },
  );

  it('stores the attribution as its type and the id of its principal only', () => {
    const record = mapper.toRecord(
      usage(
        Attribution.apiKey(apiKeyId),
        new PageConsumption({
          providerModel: mistral,
          pages: 1,
          eurPerPage: 1,
        }),
        null,
      ),
    );

    expect(record).toMatchObject({
      attributionType: AttributionType.API_KEY,
      apiKeyId,
      userId: null,
    });
  });
});
