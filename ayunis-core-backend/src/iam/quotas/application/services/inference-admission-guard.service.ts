import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import { LanguageModel } from 'src/domain/models/domain/models/language.model';
import {
  ApiKeyAttribution,
  UserAttribution,
  type Attribution,
} from 'src/domain/usage/domain/value-objects/attribution';
import { CheckQuotaUseCase } from 'src/iam/quotas/application/use-cases/check-quota/check-quota.use-case';
import { CheckQuotaQuery } from 'src/iam/quotas/application/use-cases/check-quota/check-quota.query';
import { tierToFairUseQuotaType } from 'src/iam/quotas/domain/tier-to-quota-type';
import { ApiKeyCreditLimitGuardService } from './api-key-credit-limit-guard.service';
import { CreditBudgetGuardService } from './credit-budget-guard.service';
import { CreditLimitGuardService } from './credit-limit-guard.service';
import { CreditBudgetExceededError } from 'src/iam/subscriptions/application/subscription.errors';
import {
  ApiKeyCreditLimitExceededError,
  TeamCreditLimitExceededError,
  UserCreditLimitExceededError,
} from 'src/iam/credit-limits/application/credit-limits.errors';

/** Whether `error` is a refusal for an exhausted credit budget or limit. */
export function isCreditExhaustion(error: unknown): boolean {
  return (
    error instanceof CreditBudgetExceededError ||
    error instanceof UserCreditLimitExceededError ||
    error instanceof TeamCreditLimitExceededError ||
    error instanceof ApiKeyCreditLimitExceededError
  );
}

/**
 * Flat principal shape passed to the guard. Either `userId` or `apiKeyId`
 * must be set (DB-enforced by the XOR `@Check` on `usage`). Fair-use is
 * user-scoped today, so api-key principals skip that bucket but still pay
 * the org-scoped credit budget — the binding limit in either case.
 */
export interface InferencePrincipal {
  userId?: UUID;
  apiKeyId?: UUID;
  orgId: UUID;
}

/**
 * Shared admission policy for paid model calls. Run admission checks
 * fair-use once; every paid model-call boundary checks persisted monetary
 * usage. Recording what a call consumed is the usage module's job
 * (`CollectUsageAsyncService`), which callers invoke directly.
 */
@Injectable()
export class InferenceAdmissionGuard {
  constructor(
    private readonly checkQuotaUseCase: CheckQuotaUseCase,
    private readonly creditBudgetGuardService: CreditBudgetGuardService,
    private readonly creditLimitGuardService: CreditLimitGuardService,
    private readonly apiKeyCreditLimitGuardService: ApiKeyCreditLimitGuardService,
  ) {}

  async preflight(
    principal: InferencePrincipal,
    model: LanguageModel,
  ): Promise<void> {
    if (!principal.userId) return;
    const fairUseQuotaType = tierToFairUseQuotaType(model.tier);
    if (fairUseQuotaType === null) return;
    await this.checkQuotaUseCase.execute(
      new CheckQuotaQuery(principal.userId, principal.orgId, fairUseQuotaType),
    );
  }

  async ensureModelCallAllowed(
    principal: InferencePrincipal,
    model: LanguageModel,
  ): Promise<void> {
    if (!model.consumesCredits) return;
    await this.ensureCreditsAvailable(principal);
  }

  /**
   * Refuses work that will incur paid calls later, such as an upload whose
   * processing is billed, once the organization's budget or the principal's
   * credit limit is exhausted.
   */
  async ensureCreditsAvailable(principal: InferencePrincipal): Promise<void> {
    const { monetaryLimitsApply } =
      await this.creditBudgetGuardService.ensureBudgetAvailable(
        principal.orgId,
      );
    if (!monetaryLimitsApply) return;
    if (principal.userId) {
      await this.creditLimitGuardService.ensureWithinLimits(
        principal.orgId,
        principal.userId,
      );
      return;
    }
    if (principal.apiKeyId) {
      await this.apiKeyCreditLimitGuardService.ensureWithinLimit(
        principal.orgId,
        principal.apiKeyId,
      );
    }
  }

  /**
   * Admits a paid call at a per-unit price, such as a transcription at its
   * platform price or an embedding at its model's input token cost, for
   * whom its usage is attributed to. A call without a price or with a price of 0 costs no credits and is
   * never refused, like a free model.
   */
  async ensurePricedCallAllowed(
    orgId: UUID,
    attribution: Attribution,
    price: number | null,
  ): Promise<void> {
    if (price === null || price <= 0) return;
    await this.ensureCreditsAvailable(principalOf(orgId, attribution));
  }
}

function principalOf(
  orgId: UUID,
  attribution: Attribution,
): InferencePrincipal {
  if (attribution instanceof UserAttribution && attribution.userId)
    return { orgId, userId: attribution.userId };
  if (attribution instanceof ApiKeyAttribution && attribution.apiKeyId)
    return { orgId, apiKeyId: attribution.apiKeyId };
  return { orgId };
}
