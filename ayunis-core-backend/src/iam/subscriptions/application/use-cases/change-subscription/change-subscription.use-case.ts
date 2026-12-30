import { selectManageableSubscription } from 'src/iam/subscriptions/domain/subscription-selection';
import { assertNoAccessOverlap } from 'src/iam/subscriptions/domain/subscription-overlap';
import { Injectable, Logger } from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ChangeSubscriptionCommand } from './change-subscription.command';
import { SubscriptionRepository } from 'src/iam/subscriptions/application/ports/subscription.repository.port';
import { Subscription } from 'src/iam/subscriptions/domain/subscription.entity';
import { OldSubscriptionDisposition } from 'src/iam/subscriptions/domain/value-objects/old-subscription-disposition.enum';
import { UnexpectedSubscriptionError } from 'src/iam/subscriptions/application/subscription.errors';
import { ApplicationError } from 'src/common/errors/base.error';
import { SubscriptionCreatedEvent } from 'src/iam/subscriptions/application/events/subscription-created.event';
import { SubscriptionCancelledEvent } from 'src/iam/subscriptions/application/events/subscription-cancelled.event';
import { toSubscriptionEventData } from 'src/iam/subscriptions/application/services/to-subscription-event-data.mapper';
import { ContextService } from 'src/common/context/services/context.service';
import { validateSubscriptionAccess } from 'src/iam/subscriptions/application/util/validate-subscription-access.util';
import { SubscriptionFactory } from 'src/iam/subscriptions/application/services/subscription-factory.service';
import { AcquireSeatAllocationLockUseCase } from 'src/iam/subscriptions/application/use-cases/acquire-seat-allocation-lock/acquire-seat-allocation-lock.use-case';

@Injectable()
export class ChangeSubscriptionUseCase {
  private readonly logger = new Logger(ChangeSubscriptionUseCase.name);

  constructor(
    private readonly subscriptionRepository: SubscriptionRepository,
    private readonly subscriptionFactory: SubscriptionFactory,
    private readonly eventEmitter: EventEmitter2,
    private readonly contextService: ContextService,
    private readonly acquireAllocationLock: AcquireSeatAllocationLockUseCase,
  ) {}

  @Transactional()
  async execute(command: ChangeSubscriptionCommand): Promise<Subscription> {
    this.logger.log(
      {
        orgId: command.orgId,
        type: command.type,
        disposition: command.disposition,
      },
      'Changing subscription',
    );

    try {
      return await this.change(command);
    } catch (error) {
      if (error instanceof ApplicationError) {
        throw error;
      }
      this.logger.error(
        {
          err: error as Error,
          orgId: command.orgId,
          requestingUserId: command.requestingUserId,
        },
        'Subscription change failed',
      );
      throw new UnexpectedSubscriptionError(
        'Unexpected error during subscription change',
        { error: error as Error },
      );
    }
  }

  private async change(
    command: ChangeSubscriptionCommand,
  ): Promise<Subscription> {
    validateSubscriptionAccess(
      this.contextService,
      command.requestingUserId,
      command.orgId,
    );
    await this.acquireAllocationLock.execute(command.orgId);
    const { current, subscriptions } = await this.findReplaceableSubscription(
      command.orgId,
    );
    const newSubscription = await this.subscriptionFactory.build(command);
    assertNoAccessOverlap(
      newSubscription,
      subscriptions.filter(({ id }) => id !== current.id),
    );

    const oldAccessEndsAt =
      command.disposition === OldSubscriptionDisposition.CANCEL
        ? current.accessEndOnReplacement(newSubscription.startsAt)
        : null;
    const created = await this.subscriptionRepository.replace({
      oldSubscriptionId: current.id,
      disposition: command.disposition,
      oldAccessEndsAt,
      oldCancelledAt: current.cancelledAt,
      newSubscription,
    });

    if (oldAccessEndsAt) current.endAccess(oldAccessEndsAt, new Date());
    this.emitEvents(command, current, created);
    return created;
  }

  private async findReplaceableSubscription(
    orgId: Subscription['orgId'],
  ): Promise<{ current: Subscription; subscriptions: Subscription[] }> {
    const subscriptions = await this.subscriptionRepository.findByOrgId(orgId);
    const current = selectManageableSubscription(subscriptions, orgId, true);
    return { current, subscriptions };
  }

  private emitEvents(
    command: ChangeSubscriptionCommand,
    oldSubscription: Subscription,
    newSubscription: Subscription,
  ): void {
    if (
      command.disposition === OldSubscriptionDisposition.CANCEL &&
      !oldSubscription.isActive()
    ) {
      this.safeEmit(
        SubscriptionCancelledEvent.EVENT_NAME,
        new SubscriptionCancelledEvent(
          command.orgId,
          toSubscriptionEventData(oldSubscription),
        ),
      );
    }
    this.safeEmit(
      SubscriptionCreatedEvent.EVENT_NAME,
      new SubscriptionCreatedEvent(
        command.orgId,
        toSubscriptionEventData(newSubscription),
      ),
    );
  }

  private safeEmit(eventName: string, event: object): void {
    this.eventEmitter.emitAsync(eventName, event).catch((err: unknown) => {
      this.logger.error(
        { err: err as Error, eventName },
        'Failed to emit subscription event',
      );
    });
  }
}
