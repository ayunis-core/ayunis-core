import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { SubscriptionRepository } from 'src/iam/subscriptions/application/ports/subscription.repository.port';
import { UnexpectedSubscriptionError } from 'src/iam/subscriptions/application/subscription.errors';
import { wasEverActive } from 'src/iam/subscriptions/application/util/was-ever-active.util';
import { GetFirstAccessStartQuery } from './get-first-access-start.query';

/**
 * When the organization's first subscription that actually granted access
 * started, whatever its type or source; `null` while none has. A scheduled
 * subscription counts only once it has started.
 */
@Injectable()
export class GetFirstAccessStartUseCase {
  private readonly logger = new Logger(GetFirstAccessStartUseCase.name);

  constructor(
    private readonly subscriptionRepository: SubscriptionRepository,
  ) {}

  @HandleUnexpectedErrors(UnexpectedSubscriptionError)
  async execute(query: GetFirstAccessStartQuery): Promise<Date | null> {
    this.logger.debug({ orgId: query.orgId }, 'Getting first access start');
    const subscriptions = await this.subscriptionRepository.findByOrgId(
      query.orgId,
    );
    const starts = subscriptions
      .filter(wasEverActive)
      .map((subscription) => subscription.startsAt.getTime());
    return starts.length > 0 ? new Date(Math.min(...starts)) : null;
  }
}
