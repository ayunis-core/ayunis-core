import type { UUID } from 'crypto';
import { DefaultUserCreditLimit } from 'src/iam/credit-limits/domain/default-user-credit-limit.entity';
import { ApiKeyCreditLimit } from 'src/iam/credit-limits/domain/api-key-credit-limit.entity';
import { TeamCreditLimit } from 'src/iam/credit-limits/domain/team-credit-limit.entity';
import { UserCreditLimit } from 'src/iam/credit-limits/domain/user-credit-limit.entity';
import type { CreditLimitRepository } from 'src/iam/credit-limits/application/ports/credit-limit.repository.port';

// Shared identifiers — one source of truth for credit-limits test IDs.
export const TEST_ORG_ID = '11111111-1111-1111-1111-111111111111' as UUID;
export const TEST_USER_ID = '22222222-2222-2222-2222-222222222222' as UUID;
export const TEST_TEAM_ID = '33333333-3333-3333-3333-333333333333' as UUID;
export const TEST_API_KEY_ID = '44444444-4444-4444-4444-444444444444' as UUID;

// Domain builders — sensible defaults, override only what a test asserts.
// One builder per entity subclass, so no discriminated union to juggle.
export function aUserCreditLimit(
  overrides: { orgId?: UUID; userId?: UUID; monthlyCredits?: number } = {},
): UserCreditLimit {
  const {
    orgId = TEST_ORG_ID,
    userId = TEST_USER_ID,
    monthlyCredits = 5000,
  } = overrides;
  return new UserCreditLimit({ orgId, userId, monthlyCredits });
}

export function aTeamCreditLimit(
  overrides: { orgId?: UUID; teamId?: UUID; monthlyCredits?: number } = {},
): TeamCreditLimit {
  const {
    orgId = TEST_ORG_ID,
    teamId = TEST_TEAM_ID,
    monthlyCredits = 20000,
  } = overrides;
  return new TeamCreditLimit({ orgId, teamId, monthlyCredits });
}

export function anApiKeyCreditLimit(
  overrides: { orgId?: UUID; apiKeyId?: UUID; monthlyCredits?: number } = {},
): ApiKeyCreditLimit {
  const {
    orgId = TEST_ORG_ID,
    apiKeyId = TEST_API_KEY_ID,
    monthlyCredits = 5000,
  } = overrides;
  return new ApiKeyCreditLimit({ orgId, apiKeyId, monthlyCredits });
}

export function aDefaultUserCreditLimit(
  overrides: { orgId?: UUID; monthlyCredits?: number } = {},
): DefaultUserCreditLimit {
  const { orgId = TEST_ORG_ID, monthlyCredits = 100 } = overrides;
  return new DefaultUserCreditLimit({ orgId, monthlyCredits });
}

// Port mock factory — defaults model the "empty" state: finders resolve to
// null/[], save echoes its argument, deletes resolve. Tests override per case.
export function createMockCreditLimitRepository(): jest.Mocked<CreditLimitRepository> {
  return {
    save: jest.fn().mockImplementation((limit) => Promise.resolve(limit)),
    findUserLimits: jest.fn().mockResolvedValue([]),
    findTeamLimits: jest.fn().mockResolvedValue([]),
    findApiKeyLimits: jest.fn().mockResolvedValue([]),
    findByUserId: jest.fn().mockResolvedValue(null),
    findByTeamId: jest.fn().mockResolvedValue(null),
    findByTeamIds: jest.fn().mockResolvedValue([]),
    findByApiKeyId: jest.fn().mockResolvedValue(null),
    findDefaultUserLimit: jest.fn().mockResolvedValue(null),
    deleteDefaultUserLimit: jest.fn().mockResolvedValue(undefined),
    deleteByUserId: jest.fn().mockResolvedValue(undefined),
    deleteByTeamId: jest.fn().mockResolvedValue(undefined),
    deleteByApiKeyId: jest.fn().mockResolvedValue(undefined),
    deleteByOrg: jest.fn().mockResolvedValue(undefined),
  };
}
