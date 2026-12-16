import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { GetUserCostInWindowsQuery } from 'src/domain/usage/application/use-cases/get-user-cost-in-windows/get-user-cost-in-windows.query';
import { GetUserCostInWindowsUseCase } from 'src/domain/usage/application/use-cases/get-user-cost-in-windows/get-user-cost-in-windows.use-case';
import {
  CostWindow,
  type CostWindowUsage,
} from 'src/domain/usage/domain/cost-window';
import { GetFairUseWindowsUseCase } from 'src/iam/platform-config/application/use-cases/get-fair-use-windows/get-fair-use-windows.use-case';
import type { FairUseWindows } from 'src/iam/platform-config/domain/fair-use-windows';
import { FairUseLimitReachedError } from 'src/iam/quotas/application/quotas.errors';
import {
  amountFactorAt,
  type FairUseWindowName,
} from 'src/iam/quotas/domain/fair-use-checkpoint';
import { IsUsageBasedSubscriptionQuery } from 'src/iam/subscriptions/application/use-cases/is-usage-based-subscription/is-usage-based-subscription.query';
import { IsUsageBasedSubscriptionUseCase } from 'src/iam/subscriptions/application/use-cases/is-usage-based-subscription/is-usage-based-subscription.use-case';
import { CheckFairUseQuery } from './check-fair-use.query';

const WINDOW_NAMES: readonly FairUseWindowName[] = ['short', 'long'];

type WindowUsage = Record<FairUseWindowName, CostWindowUsage>;

/**
 * The fair-use check of a user's paid work: refuses it while the user's EUR
 * cost reaches a sliding window from Platform config, read on every call so
 * a change applies to the next request. API-key principals, usage-based
 * organizations and free work are never checked.
 */
@Injectable()
export class CheckFairUseUseCase {
  private readonly logger = new Logger(CheckFairUseUseCase.name);

  constructor(
    private readonly isUsageBasedSubscriptionUseCase: IsUsageBasedSubscriptionUseCase,
    private readonly getFairUseWindowsUseCase: GetFairUseWindowsUseCase,
    private readonly getUserCostInWindowsUseCase: GetUserCostInWindowsUseCase,
  ) {}

  // No @HandleUnexpectedErrors: callers classify the refusal by its type,
  // so every error reaches them unchanged.
  async execute(query: CheckFairUseQuery): Promise<void> {
    const { userId, orgId } = query.principal;
    if (!userId) return;
    if (query.pricing && !query.pricing.isPaid) return;
    const isUsageBased = await this.isUsageBasedSubscriptionUseCase.execute(
      new IsUsageBasedSubscriptionQuery(orgId),
    );
    if (isUsageBased) return;

    const windows = await this.getFairUseWindowsUseCase.execute();
    const factor = amountFactorAt(query.checkpoint);
    const atLimit = await this.measure(orgId, userId, windows, factor);
    if (!WINDOW_NAMES.some((name) => atLimit[name].availableAt)) return;

    // Work is admitted again once the cost is below the amount itself, also
    // after the in-run ceiling stopped a run.
    const atAmount =
      factor === 1 ? atLimit : await this.measure(orgId, userId, windows, 1);
    const release = latestRelease(atAmount);
    if (!release) return;
    this.logger.log(
      {
        userId,
        orgId,
        checkpoint: query.checkpoint,
        window: release.window,
        availableAt: release.availableAt,
        windows,
        costEur: {
          short: atAmount.short.costEur,
          long: atAmount.long.costEur,
        },
      },
      'Fair-use window reached',
    );
    throw new FairUseLimitReachedError(release);
  }

  private async measure(
    orgId: UUID,
    userId: UUID,
    windows: FairUseWindows,
    factor: number,
  ): Promise<WindowUsage> {
    const [short, long] = await this.getUserCostInWindowsUseCase.execute(
      new GetUserCostInWindowsQuery(
        orgId,
        userId,
        WINDOW_NAMES.map(
          (name) =>
            new CostWindow(
              windows[name].lengthMs,
              windows[name].amountEur * factor,
            ),
        ),
      ),
    );
    return { short, long };
  }
}

/** The reached window that falls below its amount last, and when. */
function latestRelease(
  usage: WindowUsage,
): { availableAt: string; window: FairUseWindowName } | null {
  let latest: { at: Date; window: FairUseWindowName } | null = null;
  for (const window of WINDOW_NAMES) {
    const at = usage[window].availableAt;
    if (at && (!latest || at > latest.at)) latest = { at, window };
  }
  return (
    latest && { availableAt: latest.at.toISOString(), window: latest.window }
  );
}
