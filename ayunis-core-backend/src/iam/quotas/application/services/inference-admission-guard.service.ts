import { Injectable } from '@nestjs/common';
import { LanguageModel } from 'src/domain/models/domain/models/language.model';
import type { InferencePrincipal } from 'src/iam/quotas/application/models/inference-principal.model';
import { CheckQuotaUseCase } from 'src/iam/quotas/application/use-cases/check-quota/check-quota.use-case';
import { CheckQuotaQuery } from 'src/iam/quotas/application/use-cases/check-quota/check-quota.query';
import { tierToFairUseQuotaType } from 'src/iam/quotas/domain/tier-to-quota-type';
import { ApiKeyCreditLimitGuardService } from './api-key-credit-limit-guard.service';
import { CreditBudgetGuardService } from './credit-budget-guard.service';
import { CreditLimitGuardService } from './credit-limit-guard.service';
import { TrialCreditGuardService } from './trial-credit-guard.service';

/**
 * Admission policy for paid work. Run admission checks fair-use once; every
 * paid call is admitted against persisted monetary usage through
 * `PaidCallBilling`, which also records what it consumed.
 */
@Injectable()
export class InferenceAdmissionGuard {
  constructor(
    private readonly checkQuotaUseCase: CheckQuotaUseCase,
    private readonly creditBudgetGuardService: CreditBudgetGuardService,
    private readonly creditLimitGuardService: CreditLimitGuardService,
    private readonly apiKeyCreditLimitGuardService: ApiKeyCreditLimitGuardService,
    private readonly trialCreditGuardService: TrialCreditGuardService,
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

  /**
   * Refuses a paid call, or work that will incur paid calls later such as a
   * knowledge-base sync or an upload, once the organization's budget or the
   * principal's credit limit is exhausted. Without a usage-based subscription,
   * another active subscription or a trial with credits remaining must admit
   * it.
   */
  async ensureCreditsAvailable(principal: InferencePrincipal): Promise<void> {
    const { monetaryLimitsApply } =
      await this.creditBudgetGuardService.ensureBudgetAvailable(
        principal.orgId,
      );
    if (!monetaryLimitsApply) {
      await this.trialCreditGuardService.ensureSubscribedOrTrialCreditsLeft(
        principal.orgId,
      );
      return;
    }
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
}
