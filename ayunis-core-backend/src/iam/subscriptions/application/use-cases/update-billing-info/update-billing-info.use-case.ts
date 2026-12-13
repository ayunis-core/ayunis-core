import { SubscriptionBillingInfo } from 'src/iam/subscriptions/domain/subscription-billing-info.entity';
import { SubscriptionRepository } from 'src/iam/subscriptions/application/ports/subscription.repository.port';
import { UnexpectedSubscriptionError } from 'src/iam/subscriptions/application/subscription.errors';
import { findManageableSubscription } from 'src/iam/subscriptions/application/util/find-manageable-subscription.util';
import { UpdateBillingInfoCommand } from './update-billing-info.command';
import { ApplicationError } from 'src/common/errors/base.error';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { SubscriptionBillingInfoUpdatedEvent } from 'src/iam/subscriptions/application/events/subscription-billing-info-updated.event';
import type { BillingInfoEventData } from 'src/iam/subscriptions/application/models/subscription-event-data.model';
import { ContextService } from 'src/common/context/services/context.service';
import { validateSubscriptionAccess } from 'src/iam/subscriptions/application/util/validate-subscription-access.util';

@Injectable()
export class UpdateBillingInfoUseCase {
  private readonly logger = new Logger(UpdateBillingInfoUseCase.name);

  constructor(
    private readonly subscriptionRepository: SubscriptionRepository,
    private readonly eventEmitter: EventEmitter2,
    private readonly contextService: ContextService,
  ) {}

  async execute(command: UpdateBillingInfoCommand): Promise<void> {
    try {
      validateSubscriptionAccess(
        this.contextService,
        command.requestingUserId,
        command.orgId,
      );
      const subscription = await findManageableSubscription(
        this.subscriptionRepository,
        command.orgId,
      );

      const billingInfo = new SubscriptionBillingInfo({
        ...subscription.billingInfo,
        ...command.billingInfo,
      });

      await this.subscriptionRepository.updateBillingInfo(
        subscription.id,
        billingInfo,
      );

      subscription.billingInfo = billingInfo;

      this.emitBillingInfoUpdated(command, subscription.id, billingInfo);
    } catch (error) {
      if (error instanceof ApplicationError) throw error;
      this.logger.error({ err: error as Error });
      throw new UnexpectedSubscriptionError((error as Error).message, {
        error: error as Error,
      });
    }
  }

  private emitBillingInfoUpdated(
    command: UpdateBillingInfoCommand,
    subscriptionId: BillingInfoEventData['subscriptionId'],
    billingInfo: SubscriptionBillingInfo,
  ): void {
    const eventData: BillingInfoEventData = {
      companyName: billingInfo.companyName,
      street: billingInfo.street,
      houseNumber: billingInfo.houseNumber,
      postalCode: billingInfo.postalCode,
      city: billingInfo.city,
      country: billingInfo.country,
      vatNumber: billingInfo.vatNumber,
      subText: billingInfo.subText,
      orgId: command.orgId,
      subscriptionId,
    };
    this.eventEmitter
      .emitAsync(
        SubscriptionBillingInfoUpdatedEvent.EVENT_NAME,
        new SubscriptionBillingInfoUpdatedEvent(command.orgId, eventData),
      )
      .catch((err: unknown) => {
        this.logger.error(
          { err: err as Error, orgId: command.orgId },
          'Failed to emit SubscriptionBillingInfoUpdatedEvent',
        );
      });
  }
}
