import type { UUID } from 'crypto';
import type { UsageRepository } from 'src/domain/usage/application/ports/usage.repository.port';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import {
  TokenConsumption,
  TokenRate,
} from 'src/domain/usage/domain/consumptions/token-consumption';
import { Usage } from 'src/domain/usage/domain/usage.entity';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { Charge } from 'src/domain/usage/domain/value-objects/charge';
import { ProviderModel } from 'src/domain/usage/domain/value-objects/provider-model';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';

export const TEST_ORGANIZATION_ID =
  '11111111-1111-1111-1111-111111111111' as UUID;
export const TEST_USER_ID = '55555555-5555-5555-5555-555555555555' as UUID;
export const TEST_API_KEY_ID = '22222222-2222-2222-2222-222222222222' as UUID;
export const TEST_SECOND_API_KEY_ID =
  '33333333-3333-3333-3333-333333333333' as UUID;

export function createMockUsageRepository(): jest.Mocked<UsageRepository> {
  return {
    save: jest.fn().mockResolvedValue(undefined),
    saveBatch: jest.fn().mockResolvedValue(undefined),
    anonymiseOrganization: jest.fn().mockResolvedValue(0),
    findByOrganization: jest.fn().mockResolvedValue([]),
    findByUser: jest.fn().mockResolvedValue([]),
    getProviderUsage: jest.fn().mockResolvedValue([]),
    getModelDistribution: jest.fn().mockResolvedValue([]),
    getCategoryUsage: jest.fn().mockResolvedValue([]),
    getUserUsage: jest.fn(),
    getApiKeyUsage: jest.fn().mockResolvedValue([]),
    getUsageStats: jest.fn(),
    getUsageCount: jest.fn().mockResolvedValue(0),
    getCreditsConsumed: jest.fn().mockResolvedValue(0),
    getCreditTotalsByOrganization: jest.fn().mockResolvedValue([]),
    getTotalMonthlyCreditUsageForUser: jest.fn().mockResolvedValue(0),
    getMonthlyCreditUsagePerUser: jest.fn().mockResolvedValue(new Map()),
    getTotalMonthlyCreditUsageForApiKey: jest.fn().mockResolvedValue(0),
    getMonthlyCreditUsagePerApiKey: jest.fn().mockResolvedValue(new Map()),
  };
}

export function buildTokenUsage(
  overrides: Partial<ConstructorParameters<typeof Usage>[0]> = {},
): Usage {
  return new Usage({
    organizationId: TEST_ORGANIZATION_ID,
    attribution: Attribution.user(TEST_USER_ID),
    category: UsageCategory.CHAT,
    consumption: new TokenConsumption({
      providerModel: new ProviderModel(ModelProvider.OPENAI, 'gpt-4o'),
      inputTokens: 1200,
      outputTokens: 300,
      rate: new TokenRate(2.5, 10),
    }),
    charge: new Charge(0.006, 0.6),
    requestId: '44444444-4444-4444-4444-444444444444',
    ...overrides,
  });
}
