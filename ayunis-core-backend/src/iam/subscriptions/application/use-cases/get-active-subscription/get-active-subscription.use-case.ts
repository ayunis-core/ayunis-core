import { selectServingSubscription } from 'src/iam/subscriptions/domain/subscription-selection';
import { Injectable, Logger } from '@nestjs/common';
import { GetActiveSubscriptionQuery } from './get-active-subscription.query';
import { SubscriptionRepository } from 'src/iam/subscriptions/application/ports/subscription.repository.port';
import { Subscription } from 'src/iam/subscriptions/domain/subscription.entity';
import { GetInvitesByOrgUseCase } from 'src/iam/invites/application/use-cases/get-invites-by-org/get-invites-by-org.use-case';
import { SubscriptionNotFoundError } from 'src/iam/subscriptions/domain/subscription.errors';
import { ApplicationError } from 'src/common/errors/base.error';
import { FindUsersByOrgIdUseCase } from 'src/iam/users/application/use-cases/find-users-by-org-id/find-users-by-org-id.use-case';
import { ContextService } from 'src/common/context/services/context.service';
import { validateSubscriptionAccess } from 'src/iam/subscriptions/application/util/validate-subscription-access.util';
import { countSeatUsage } from 'src/iam/subscriptions/application/util/count-seat-usage.util';
import { isSeatBased } from 'src/iam/subscriptions/domain/subscription-type-guards';

@Injectable()
export class GetActiveSubscriptionUseCase {
  private readonly logger = new Logger(GetActiveSubscriptionUseCase.name);

  constructor(
    private readonly subscriptionRepository: SubscriptionRepository,
    private readonly getInvitesByOrgUseCase: GetInvitesByOrgUseCase,
    private readonly findUsersByOrgIdUseCase: FindUsersByOrgIdUseCase,
    private readonly contextService: ContextService,
  ) {}

  async execute(query: GetActiveSubscriptionQuery): Promise<{
    subscription: Subscription;
    availableSeats: number | null;
    nextRenewalDate: Date;
  }> {
    this.logger.log(
      {
        orgId: query.orgId,
        requestingUserId: query.requestingUserId,
      },
      'Getting subscription',
    );

    try {
      this.logger.debug('Checking if user is from organization');
      validateSubscriptionAccess(
        this.contextService,
        query.requestingUserId,
        query.orgId,
      );

      const subscription = await this.findActiveSubscription(query.orgId);

      const availableSeats = isSeatBased(subscription)
        ? subscription.availableSeats(
            await countSeatUsage(
              query,
              this.getInvitesByOrgUseCase,
              this.findUsersByOrgIdUseCase,
            ),
          )
        : null;
      const nextRenewalDate = subscription.nextRenewalDate();
      return { subscription, availableSeats, nextRenewalDate };
    } catch (error) {
      if (error instanceof ApplicationError) {
        // Already logged and properly typed error, just rethrow
        throw error;
      }
      this.logger.error(
        {
          err: error as Error,
          orgId: query.orgId,
          requestingUserId: query.requestingUserId,
        },
        'Getting subscription failed',
      );
      throw error;
    }
  }

  private async findActiveSubscription(
    orgId: GetActiveSubscriptionQuery['orgId'],
  ): Promise<Subscription> {
    const subscription = selectServingSubscription(
      await this.subscriptionRepository.findByOrgId(orgId),
      orgId,
    );
    if (!subscription) {
      this.logger.warn({ orgId }, 'Subscription not found');
      throw new SubscriptionNotFoundError(orgId);
    }
    return subscription;
  }
}
