import { Injectable, Logger } from '@nestjs/common';
import { GetLatestSubscriptionQuery } from './get-latest-subscription.query';
import { SubscriptionRepository } from 'src/iam/subscriptions/application/ports/subscription.repository.port';
import { Subscription } from 'src/iam/subscriptions/domain/subscription.entity';
import { GetInvitesByOrgUseCase } from 'src/iam/invites/application/use-cases/get-invites-by-org/get-invites-by-org.use-case';
import { FindUsersByOrgIdUseCase } from 'src/iam/users/application/use-cases/find-users-by-org-id/find-users-by-org-id.use-case';
import {
  SubscriptionNotFoundError,
  UnexpectedSubscriptionError,
} from 'src/iam/subscriptions/application/subscription.errors';
import { ApplicationError } from 'src/common/errors/base.error';
import { ContextService } from 'src/common/context/services/context.service';
import { validateSubscriptionAccess } from 'src/iam/subscriptions/application/util/validate-subscription-access.util';
import { computeAvailableSeats } from 'src/iam/subscriptions/application/util/compute-available-seats.util';
import { getNextRenewalDate } from 'src/iam/subscriptions/application/util/get-next-renewal-date.util';
import { selectCurrentSubscription } from 'src/iam/subscriptions/application/util/find-manageable-subscription.util';

@Injectable()
export class GetLatestSubscriptionUseCase {
  private readonly logger = new Logger(GetLatestSubscriptionUseCase.name);

  constructor(
    private readonly subscriptionRepository: SubscriptionRepository,
    private readonly getInvitesByOrgUseCase: GetInvitesByOrgUseCase,
    private readonly findUsersByOrgIdUseCase: FindUsersByOrgIdUseCase,
    private readonly contextService: ContextService,
  ) {}

  async execute(query: GetLatestSubscriptionQuery): Promise<{
    subscription: Subscription;
    availableSeats: number | null;
    nextRenewalDate: Date;
  }> {
    this.logger.log(
      {
        orgId: query.orgId,
        requestingUserId: query.requestingUserId,
      },
      'Getting latest subscription',
    );

    try {
      validateSubscriptionAccess(
        this.contextService,
        query.requestingUserId,
        query.orgId,
      );

      const subscription = selectCurrentSubscription(
        await this.subscriptionRepository.findByOrgId(query.orgId),
      );

      if (!subscription) {
        throw new SubscriptionNotFoundError(query.orgId);
      }

      const availableSeats = await computeAvailableSeats(
        subscription,
        query.orgId,
        query.requestingUserId,
        this.getInvitesByOrgUseCase,
        this.findUsersByOrgIdUseCase,
      );
      const nextRenewalDate = getNextRenewalDate(subscription);

      return { subscription, availableSeats, nextRenewalDate };
    } catch (error) {
      if (error instanceof ApplicationError) throw error;
      this.logger.error(
        { err: error as Error },
        'Error getting latest subscription',
      );
      throw new UnexpectedSubscriptionError(
        'Failed to get latest subscription',
      );
    }
  }
}
