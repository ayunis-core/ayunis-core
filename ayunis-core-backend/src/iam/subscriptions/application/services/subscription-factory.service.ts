import {
  assertPositiveSeatCount,
  assertSeatsCoverUsage,
  type SeatUsage,
} from 'src/iam/subscriptions/domain/seat-allocation';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { UUID } from 'crypto';
import { isSeatBased } from 'src/iam/subscriptions/domain/subscription-type-guards';
import { Subscription } from 'src/iam/subscriptions/domain/subscription.entity';
import { SeatBasedSubscription } from 'src/iam/subscriptions/domain/seat-based-subscription.entity';
import { UsageBasedSubscription } from 'src/iam/subscriptions/domain/usage-based-subscription.entity';
import { SubscriptionBillingInfo } from 'src/iam/subscriptions/domain/subscription-billing-info.entity';
import { SubscriptionType } from 'src/iam/subscriptions/domain/value-objects/subscription-type.enum';
import { InvalidSubscriptionDataError } from 'src/iam/subscriptions/domain/subscription.errors';
import { CountPendingInvitesByOrgIdQuery } from 'src/iam/invites/application/use-cases/count-pending-invites-by-org-id/count-pending-invites-by-org-id.query';
import { CountUsersByOrgIdQuery } from 'src/iam/users/application/use-cases/count-users-by-org-id/count-users-by-org-id.query';
import { CountPendingInvitesByOrgIdUseCase } from 'src/iam/invites/application/use-cases/count-pending-invites-by-org-id/count-pending-invites-by-org-id.use-case';
import { CountUsersByOrgIdUseCase } from 'src/iam/users/application/use-cases/count-users-by-org-id/count-users-by-org-id.use-case';

/**
 * The data required to construct a brand-new subscription. Shared by the
 * create and change (cancel/delete + recreate) flows — both their commands
 * satisfy this shape structurally.
 */
export interface BuildSubscriptionParams {
  orgId: UUID;
  type: SubscriptionType;
  noOfSeats?: number;
  monthlyCredits?: number;
  companyName: string;
  subText?: string;
  street: string;
  houseNumber: string;
  postalCode: string;
  city: string;
  country: string;
  vatNumber?: string;
  startsAt?: Date;
  endsAt?: Date;
  /** Only for contracts synced from outside. */
  cancelledAt?: Date | null;
  renewalCycleAnchor?: Date;
}

/**
 * Gathers what a new {@link Subscription} needs (used seats, configured price)
 * and creates it. Shared by the create, change and sync flows; the rules for a
 * valid new subscription live in the domain.
 *
 * It does NOT enforce the "at most one non-cancelled subscription" invariant —
 * that belongs to the caller, since create and change differ on it.
 */
@Injectable()
export class SubscriptionFactory {
  private readonly logger = new Logger(SubscriptionFactory.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly countInvites: CountPendingInvitesByOrgIdUseCase,
    private readonly countUsers: CountUsersByOrgIdUseCase,
  ) {}

  async build(
    params: BuildSubscriptionParams,
    existing?: Subscription,
  ): Promise<Subscription> {
    this.logger.log(
      {
        orgId: params.orgId,
        type: params.type,
        noOfSeats: params.noOfSeats,
        monthlyCredits: params.monthlyCredits,
      },
      'Building subscription',
    );
    if (params.type === SubscriptionType.USAGE_BASED) {
      return UsageBasedSubscription.create({
        orgId: params.orgId,
        monthlyCredits: params.monthlyCredits,
        startsAt: params.startsAt,
        endsAt: params.endsAt,
        cancelledAt: params.cancelledAt,
        billingInfo: this.buildBillingInfo(params),
      });
    }
    return this.buildSeatBased(params, existing);
  }

  private async buildSeatBased(
    params: BuildSubscriptionParams,
    existing?: Subscription,
  ): Promise<SeatBasedSubscription> {
    const { orgId, noOfSeats = 1 } = params;
    assertPositiveSeatCount(noOfSeats);
    const keepsSeats =
      existing !== undefined &&
      isSeatBased(existing) &&
      existing.hasSeatAllocation(orgId, params.noOfSeats);
    if (!keepsSeats) {
      assertSeatsCoverUsage(orgId, noOfSeats, await this.countSeats(orgId));
    }

    const pricePerSeat = this.configService.get<number>(
      'subscriptions.pricePerSeatYearly',
    );
    if (!pricePerSeat) {
      throw new InvalidSubscriptionDataError('Price per seat not configured');
    }

    return SeatBasedSubscription.create({
      orgId,
      noOfSeats,
      pricePerSeat,
      startsAt: params.startsAt,
      endsAt: params.endsAt,
      cancelledAt: params.cancelledAt,
      renewalCycleAnchor: params.renewalCycleAnchor,
      billingInfo: this.buildBillingInfo(params),
    });
  }

  private async countSeats(orgId: UUID): Promise<SeatUsage> {
    const [openInvites, users] = await Promise.all([
      this.countInvites.execute(new CountPendingInvitesByOrgIdQuery(orgId)),
      this.countUsers.execute(new CountUsersByOrgIdQuery(orgId)),
    ]);
    return { users, openInvites };
  }

  private buildBillingInfo(
    params: BuildSubscriptionParams,
  ): SubscriptionBillingInfo {
    return new SubscriptionBillingInfo({
      companyName: params.companyName,
      subText: params.subText,
      street: params.street,
      houseNumber: params.houseNumber,
      postalCode: params.postalCode,
      city: params.city,
      country: params.country,
      vatNumber: params.vatNumber,
    });
  }
}
