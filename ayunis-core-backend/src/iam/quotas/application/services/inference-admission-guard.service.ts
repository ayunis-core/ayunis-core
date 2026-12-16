import { Injectable } from '@nestjs/common';
import type { InferencePrincipal } from 'src/iam/quotas/application/models/inference-principal.model';
import { ApiKeyCreditLimitGuardService } from './api-key-credit-limit-guard.service';
import { CreditBudgetGuardService } from './credit-budget-guard.service';
import { CreditLimitGuardService } from './credit-limit-guard.service';
import { TrialCreditGuardService } from './trial-credit-guard.service';

/**
 * Monetary admission of paid work: every paid call is admitted against
 * persisted monetary usage through `PaidCallBilling`, which also records what
 * it consumed.
 */
@Injectable()
export class InferenceAdmissionGuard {
  constructor(
    private readonly creditBudgetGuardService: CreditBudgetGuardService,
    private readonly creditLimitGuardService: CreditLimitGuardService,
    private readonly apiKeyCreditLimitGuardService: ApiKeyCreditLimitGuardService,
    private readonly trialCreditGuardService: TrialCreditGuardService,
  ) {}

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
