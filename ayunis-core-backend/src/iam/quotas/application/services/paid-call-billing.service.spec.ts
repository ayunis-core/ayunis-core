import { randomUUID } from 'crypto';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import type { CollectCriticalUsageUseCase } from 'src/domain/usage/application/use-cases/collect-critical-usage/collect-critical-usage.use-case';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import {
  ApiKeyCreditLimitExceededError,
  UserCreditLimitExceededError,
} from 'src/iam/credit-limits/application/credit-limits.errors';
import {
  AudioPricing,
  TokenPricing,
} from 'src/iam/quotas/application/models/call-pricing.model';
import type { CheckQuotaUseCase } from 'src/iam/quotas/application/use-cases/check-quota/check-quota.use-case';
import { CreditBudgetExceededError } from 'src/iam/subscriptions/application/subscription.errors';
import type { ApiKeyCreditLimitGuardService } from './api-key-credit-limit-guard.service';
import type { CreditBudgetGuardService } from './credit-budget-guard.service';
import type { CreditLimitGuardService } from './credit-limit-guard.service';
import type { TrialCreditGuardService } from './trial-credit-guard.service';
import { InferenceAdmissionGuard } from './inference-admission-guard.service';
import { PaidCallBilling } from './paid-call-billing.service';

describe('PaidCallBilling.admit', () => {
  const orgId = randomUUID();
  const userId = randomUUID();
  const apiKeyId = randomUUID();
  const billedTo = (attribution: Attribution) => ({
    organizationId: orgId,
    attribution,
    category: UsageCategory.DOCUMENT_PROCESSING,
  });
  const languageModel = (costs: {
    inputTokenCost?: number;
    outputTokenCost?: number;
  }) => ({ provider: ModelProvider.MISTRAL, name: 'mistral-large', ...costs });

  let budgetExhausted: boolean;
  let userLimitReached: boolean;
  let apiKeyLimitReached: boolean;
  let paidCalls: PaidCallBilling;

  beforeEach(() => {
    budgetExhausted = false;
    userLimitReached = false;
    apiKeyLimitReached = false;
    paidCalls = new PaidCallBilling(
      new InferenceAdmissionGuard(
        {} as CheckQuotaUseCase,
        {
          ensureBudgetAvailable: async () => {
            if (budgetExhausted) throw new CreditBudgetExceededError();
            return { monetaryLimitsApply: true };
          },
        } as unknown as CreditBudgetGuardService,
        {
          ensureWithinLimits: async () => {
            if (userLimitReached) throw new UserCreditLimitExceededError();
          },
        } as unknown as CreditLimitGuardService,
        {
          ensureWithinLimit: async () => {
            if (apiKeyLimitReached) throw new ApiKeyCreditLimitExceededError();
          },
        } as unknown as ApiKeyCreditLimitGuardService,
        {} as TrialCreditGuardService,
      ),
      {} as CollectCriticalUsageUseCase,
    );
  });

  it.each([
    ['a model without token costs', TokenPricing.of(languageModel({}))],
    [
      'a model priced 0',
      TokenPricing.of(languageModel({ inputTokenCost: 0, outputTokenCost: 0 })),
    ],
    [
      'an embedding model priced 0 per input token',
      TokenPricing.inputOnly(
        languageModel({ inputTokenCost: 0, outputTokenCost: 5 }),
      ),
    ],
    ['a unit price that is not set', new AudioPricing(null)],
    ['a unit price of 0', new AudioPricing(0)],
  ])('never refuses a call of %s, which costs no credits', async (_, price) => {
    budgetExhausted = true;

    await expect(
      paidCalls.admit(billedTo(Attribution.user(userId)), price),
    ).resolves.toBeUndefined();
  });

  it('refuses a paid model call once the organization budget is exhausted', async () => {
    budgetExhausted = true;

    await expect(
      paidCalls.admit(
        billedTo(Attribution.user(userId)),
        TokenPricing.of(
          languageModel({ inputTokenCost: 0, outputTokenCost: 6 }),
        ),
      ),
    ).rejects.toBeInstanceOf(CreditBudgetExceededError);
  });

  it('refuses a priced call attributed to a user who reached their credit limit', async () => {
    userLimitReached = true;

    await expect(
      paidCalls.admit(
        billedTo(Attribution.user(userId)),
        new AudioPricing(0.006),
      ),
    ).rejects.toBeInstanceOf(UserCreditLimitExceededError);
  });

  it('refuses a priced call attributed to an API key that reached its credit limit', async () => {
    apiKeyLimitReached = true;

    await expect(
      paidCalls.admit(
        billedTo(Attribution.apiKey(apiKeyId)),
        new AudioPricing(0.006),
      ),
    ).rejects.toBeInstanceOf(ApiKeyCreditLimitExceededError);
  });

  it("holds a priced call attributed to the organization only to the organization's budget", async () => {
    userLimitReached = true;
    apiKeyLimitReached = true;

    await expect(
      paidCalls.admit(
        billedTo(Attribution.organization()),
        new AudioPricing(0.006),
      ),
    ).resolves.toBeUndefined();
  });
});
