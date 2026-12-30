import { selectManageableSubscription } from 'src/iam/subscriptions/domain/subscription-selection';
import { assertNoAccessOverlap } from 'src/iam/subscriptions/domain/subscription-overlap';
import { Injectable, Logger } from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { ContextService } from 'src/common/context/services/context.service';
import { isSeatBased } from 'src/iam/subscriptions/domain/subscription-type-guards';
import type { Subscription } from 'src/iam/subscriptions/domain/subscription.entity';
import { SubscriptionRepository } from 'src/iam/subscriptions/application/ports/subscription.repository.port';
import { UnexpectedSubscriptionError } from 'src/iam/subscriptions/application/subscription.errors';
import { validateSubscriptionAccess } from 'src/iam/subscriptions/application/util/validate-subscription-access.util';
import { UpdateStartDateCommand } from './update-start-date.command';
import { AcquireSeatAllocationLockUseCase } from 'src/iam/subscriptions/application/use-cases/acquire-seat-allocation-lock/acquire-seat-allocation-lock.use-case';

@Injectable()
export class UpdateStartDateUseCase {
  private readonly logger = new Logger(UpdateStartDateUseCase.name);

  constructor(
    private readonly subscriptionRepository: SubscriptionRepository,
    private readonly contextService: ContextService,
    private readonly acquireAllocationLock: AcquireSeatAllocationLockUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedSubscriptionError)
  @Transactional()
  async execute(command: UpdateStartDateCommand): Promise<Subscription> {
    this.logger.log(
      {
        orgId: command.orgId,
        requestingUserId: command.requestingUserId,
        startsAt: command.startsAt.toISOString(),
      },
      'Updating subscription start date',
    );

    validateSubscriptionAccess(
      this.contextService,
      command.requestingUserId,
      command.orgId,
    );

    await this.acquireAllocationLock.execute(command.orgId);
    const subscriptions = await this.subscriptionRepository.findByOrgId(
      command.orgId,
    );
    const subscription = selectManageableSubscription(
      subscriptions,
      command.orgId,
    );
    subscription.assertCanStartAt(command.startsAt);
    assertNoAccessOverlap(
      {
        orgId: subscription.orgId,
        startsAt: command.startsAt,
        endsAt: subscription.accessEnd(),
      },
      subscriptions.filter(({ id }) => id !== subscription.id),
    );

    return await this.subscriptionRepository.updateStartDate({
      subscriptionId: subscription.id,
      startsAt: command.startsAt,
      renewalCycleAnchor: isSeatBased(subscription)
        ? command.startsAt
        : undefined,
    });
  }
}
