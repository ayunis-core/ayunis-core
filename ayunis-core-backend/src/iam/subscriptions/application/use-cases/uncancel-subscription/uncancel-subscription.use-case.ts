import { selectManageableSubscription } from 'src/iam/subscriptions/domain/subscription-selection';
import { assertNoAccessOverlap } from 'src/iam/subscriptions/domain/subscription-overlap';
import { Injectable, Logger } from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { UncancelSubscriptionCommand } from './uncancel-subscription.command';
import { SubscriptionRepository } from 'src/iam/subscriptions/application/ports/subscription.repository.port';
import { UnexpectedSubscriptionError } from 'src/iam/subscriptions/application/subscription.errors';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { SubscriptionUncancelledEvent } from 'src/iam/subscriptions/application/events/subscription-uncancelled.event';
import { toSubscriptionEventData } from 'src/iam/subscriptions/application/services/to-subscription-event-data.mapper';
import { ContextService } from 'src/common/context/services/context.service';
import { validateSubscriptionAccess } from 'src/iam/subscriptions/application/util/validate-subscription-access.util';
import type { Subscription } from 'src/iam/subscriptions/domain/subscription.entity';
import { AcquireSeatAllocationLockUseCase } from 'src/iam/subscriptions/application/use-cases/acquire-seat-allocation-lock/acquire-seat-allocation-lock.use-case';

@Injectable()
export class UncancelSubscriptionUseCase {
  private readonly logger = new Logger(UncancelSubscriptionUseCase.name);

  constructor(
    private readonly subscriptionRepository: SubscriptionRepository,
    private readonly eventEmitter: EventEmitter2,
    private readonly contextService: ContextService,
    private readonly acquireAllocationLock: AcquireSeatAllocationLockUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedSubscriptionError)
  @Transactional()
  async execute(command: UncancelSubscriptionCommand): Promise<void> {
    this.logger.log(
      {
        orgId: command.orgId,
        requestingUserId: command.requestingUserId,
      },
      'Uncancelling subscription',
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
      true,
    );
    subscription.uncancel(new Date());
    assertNoAccessOverlap(
      subscription,
      subscriptions.filter(({ id }) => id !== subscription.id),
    );
    await this.subscriptionRepository.update(subscription);
    this.logger.debug(
      { subscriptionId: subscription.id, orgId: command.orgId },
      'Subscription uncancelled successfully',
    );
    this.emitUncancelledEvent(command.orgId, subscription);
  }

  private emitUncancelledEvent(
    orgId: UncancelSubscriptionCommand['orgId'],
    subscription: Subscription,
  ): void {
    this.eventEmitter
      .emitAsync(
        SubscriptionUncancelledEvent.EVENT_NAME,
        new SubscriptionUncancelledEvent(
          orgId,
          toSubscriptionEventData(subscription),
        ),
      )
      .catch((err: unknown) => {
        this.logger.error(
          { err: err as Error, orgId },
          'Failed to emit SubscriptionUncancelledEvent',
        );
      });
  }
}
