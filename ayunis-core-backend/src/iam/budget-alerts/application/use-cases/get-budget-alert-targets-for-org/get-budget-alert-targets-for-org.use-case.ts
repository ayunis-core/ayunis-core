import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import type { UserCreditLimitOverviewItem } from 'src/iam/credit-limits/application/use-cases/get-user-credit-limits-overview/user-credit-limit.result';
import type { TeamCreditLimitOverviewItem } from 'src/iam/credit-limits/application/use-cases/get-team-credit-limits-overview/team-credit-limit.result';
import type { ApiKeyCreditLimitOverviewItem } from 'src/iam/credit-limits/application/use-cases/get-api-key-credit-limits-overview/api-key-credit-limit.result';
import { GetMonthlyCreditUsageUseCase } from 'src/domain/usage/application/use-cases/get-monthly-credit-usage/get-monthly-credit-usage.use-case';
import { GetMonthlyCreditUsageQuery } from 'src/domain/usage/application/use-cases/get-monthly-credit-usage/get-monthly-credit-usage.query';
import { GetMonthlyCreditLimitUseCase } from 'src/iam/subscriptions/application/use-cases/get-monthly-credit-limit/get-monthly-credit-limit.use-case';
import { GetMonthlyCreditLimitQuery } from 'src/iam/subscriptions/application/use-cases/get-monthly-credit-limit/get-monthly-credit-limit.query';
import { GetUserCreditLimitsOverviewUseCase } from 'src/iam/credit-limits/application/use-cases/get-user-credit-limits-overview/get-user-credit-limits-overview.use-case';
import { GetUserCreditLimitsOverviewQuery } from 'src/iam/credit-limits/application/use-cases/get-user-credit-limits-overview/get-user-credit-limits-overview.query';
import { GetTeamCreditLimitsOverviewUseCase } from 'src/iam/credit-limits/application/use-cases/get-team-credit-limits-overview/get-team-credit-limits-overview.use-case';
import { GetTeamCreditLimitsOverviewQuery } from 'src/iam/credit-limits/application/use-cases/get-team-credit-limits-overview/get-team-credit-limits-overview.query';
import { GetApiKeyCreditLimitsOverviewUseCase } from 'src/iam/credit-limits/application/use-cases/get-api-key-credit-limits-overview/get-api-key-credit-limits-overview.use-case';
import { GetApiKeyCreditLimitsOverviewQuery } from 'src/iam/credit-limits/application/use-cases/get-api-key-credit-limits-overview/get-api-key-credit-limits-overview.query';
import { BudgetAlertScope } from 'src/iam/budget-alerts/domain/value-objects/budget-alert-scope.enum';
import type { BudgetTarget } from 'src/iam/budget-alerts/application/util/budget-alert-crossing.util';
import { UnexpectedBudgetAlertError } from 'src/iam/budget-alerts/application/budget-alerts.errors';
import { GetBudgetAlertTargetsForOrgQuery } from './get-budget-alert-targets-for-org.query';

function currentMonthStartUtc(): Date {
  const now = new Date();

  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

export interface BudgetAlertTargets {
  periodStart: Date;
  targets: BudgetTarget[];
}

@Injectable()
export class GetBudgetAlertTargetsForOrgUseCase {
  private readonly logger = new Logger(GetBudgetAlertTargetsForOrgUseCase.name);

  constructor(
    private readonly getMonthlyCreditLimitUseCase: GetMonthlyCreditLimitUseCase,
    private readonly getMonthlyCreditUsageUseCase: GetMonthlyCreditUsageUseCase,
    private readonly getUserCreditLimitsOverviewUseCase: GetUserCreditLimitsOverviewUseCase,
    private readonly getTeamCreditLimitsOverviewUseCase: GetTeamCreditLimitsOverviewUseCase,
    private readonly getApiKeyCreditLimitsOverviewUseCase: GetApiKeyCreditLimitsOverviewUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedBudgetAlertError)
  async execute(
    query: GetBudgetAlertTargetsForOrgQuery,
  ): Promise<BudgetAlertTargets | null> {
    this.logger.log({ orgId: query.orgId }, 'execute');

    const { monthlyCredits, startsAt } =
      await this.getMonthlyCreditLimitUseCase.execute(
        new GetMonthlyCreditLimitQuery(query.orgId),
      );

    if (monthlyCredits === null) {
      return null;
    }

    // Each scope must measure the same window its enforcement uses: the org
    // budget guard anchors on the subscription start, while user and team
    // and API key limits are enforced over the plain calendar month
    // (CreditLimitGuardService, ApiKeyCreditLimitGuardService) — narrowing
    // them to the subscription start would under-count and alert late or never.
    const [orgUsage, userItems, teamItems, apiKeyItems] = await Promise.all([
      this.getMonthlyCreditUsageUseCase.execute(
        new GetMonthlyCreditUsageQuery(query.orgId, startsAt ?? undefined),
      ),
      this.getUserCreditLimitsOverviewUseCase.execute(
        new GetUserCreditLimitsOverviewQuery(undefined, true),
      ),
      this.getTeamCreditLimitsOverviewUseCase.execute(
        new GetTeamCreditLimitsOverviewQuery(),
      ),
      // Revoked or expired keys cannot consume credits anymore, so a warning
      // (especially "raise the limit to continue") would be misleading.
      this.getApiKeyCreditLimitsOverviewUseCase.execute(
        new GetApiKeyCreditLimitsOverviewQuery(undefined, true),
      ),
    ]);

    return {
      periodStart: currentMonthStartUtc(),
      targets: this.buildTargets(
        {
          orgId: query.orgId,
          monthlyCredits,
          creditsUsed: orgUsage.creditsUsed,
        },
        { userItems, teamItems, apiKeyItems },
      ),
    };
  }

  private buildTargets(
    org: { orgId: UUID; monthlyCredits: number; creditsUsed: number },
    items: {
      userItems: UserCreditLimitOverviewItem[];
      teamItems: TeamCreditLimitOverviewItem[];
      apiKeyItems: ApiKeyCreditLimitOverviewItem[];
    },
  ): BudgetTarget[] {
    return [
      {
        scope: BudgetAlertScope.ORG,
        targetId: org.orgId,
        name: '',
        monthlyCredits: org.monthlyCredits,
        creditsUsed: org.creditsUsed,
      },
      ...items.userItems.map((item) => ({
        scope: BudgetAlertScope.USER,
        targetId: item.userId,
        name: item.name,
        monthlyCredits: item.monthlyCredits,
        creditsUsed: item.creditsUsed,
      })),
      ...items.teamItems.map((item) => ({
        scope: BudgetAlertScope.TEAM,
        targetId: item.teamId,
        name: item.name,
        monthlyCredits: item.monthlyCredits,
        creditsUsed: item.creditsUsed,
      })),
      ...items.apiKeyItems.map((item) => ({
        scope: BudgetAlertScope.API_KEY,
        targetId: item.apiKeyId,
        name: item.name,
        monthlyCredits: item.monthlyCredits,
        creditsUsed: item.creditsUsed,
      })),
    ];
  }
}
