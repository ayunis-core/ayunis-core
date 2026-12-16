import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UserCostRepository } from 'src/domain/usage/application/ports/user-cost.repository.port';
import { UnexpectedUsageError } from 'src/domain/usage/application/usage.errors';
import {
  CostWindowUsage,
  type CostEntry,
} from 'src/domain/usage/domain/cost-window';
import { GetUserCostInWindowsQuery } from './get-user-cost-in-windows.query';

/**
 * A user's EUR cost in each sliding window, measured from now, in the order
 * of the query's windows. Sums the stored cost, never credits, so the
 * organization's credit rate has no effect.
 */
@Injectable()
export class GetUserCostInWindowsUseCase {
  private readonly logger = new Logger(GetUserCostInWindowsUseCase.name);

  constructor(private readonly userCostRepository: UserCostRepository) {}

  @HandleUnexpectedErrors(UnexpectedUsageError)
  async execute(query: GetUserCostInWindowsQuery): Promise<CostWindowUsage[]> {
    const { organizationId, userId, windows } = query;
    this.logger.debug(
      { organizationId, userId, windowCount: windows.length },
      'Getting user cost in windows',
    );

    const now = new Date();
    const starts = windows.map((window) => window.start(now));
    const costs = await this.userCostRepository.sumCostSince(
      organizationId,
      userId,
      starts,
    );
    const reached = windows.map((window, i) => window.isReachedBy(costs[i]));
    const entries = await this.loadEntriesOfReachedWindows(
      query,
      starts.filter((_, i) => reached[i]),
    );

    // A reached window is measured on its entries, which can include entries
    // recorded after the sums were read, so its cost matches its release time.
    return windows.map((window, i) =>
      reached[i]
        ? window.measure(
            entries.filter((e) => e.createdAt.getTime() > starts[i].getTime()),
          )
        : new CostWindowUsage(costs[i], null),
    );
  }

  private async loadEntriesOfReachedWindows(
    { organizationId, userId }: GetUserCostInWindowsQuery,
    starts: Date[],
  ): Promise<CostEntry[]> {
    if (starts.length === 0) return [];
    const earliest = new Date(Math.min(...starts.map((s) => s.getTime())));
    return this.userCostRepository.findCostEntriesSince(
      organizationId,
      userId,
      earliest,
    );
  }
}
