import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HasActiveSubscriptionUseCase } from './application/use-cases/has-active-subscription/has-active-subscription.use-case';
import { GetFirstAccessStartUseCase } from './application/use-cases/get-first-access-start/get-first-access-start.use-case';
import { GetActiveSubscriptionUseCase } from './application/use-cases/get-active-subscription/get-active-subscription.use-case';
import { GetLatestSubscriptionUseCase } from './application/use-cases/get-latest-subscription/get-latest-subscription.use-case';
import { ListOrgSubscriptionsUseCase } from './application/use-cases/list-org-subscriptions/list-org-subscriptions.use-case';
import { CreateSubscriptionUseCase } from './application/use-cases/create-subscription/create-subscription.use-case';
import { CancelSubscriptionUseCase } from './application/use-cases/cancel-subscription/cancel-subscription.use-case';
import { UncancelSubscriptionUseCase } from './application/use-cases/uncancel-subscription/uncancel-subscription.use-case';
import { SubscriptionRepository } from 'src/iam/subscriptions/application/ports/subscription.repository.port';
import { LocalSubscriptionsRepository } from './infrastructure/persistence/local/local-subscriptions.repository';
import {
  SubscriptionRecord,
  SeatBasedSubscriptionRecord,
  UsageBasedSubscriptionRecord,
} from './infrastructure/persistence/local/schema/subscription.record';
import { SubscriptionMapper } from './infrastructure/persistence/local/mappers/subscription.mapper';
import { SubscriptionsController } from './presenters/http/subscriptions.controller';
import { SuperAdminSubscriptionsController } from './presenters/http/super-admin-subscriptions.controller';
import { SubscriptionResponseMapper } from './presenters/http/mappers/subscription-response.mapper';
import { UsersModule } from 'src/iam/users/users.module';
import { InvitesModule } from 'src/iam/invites/invites.module';
import { UpdateSeatsUseCase } from './application/use-cases/update-seats/update-seats.use-case';
import { UpdateBillingInfoUseCase } from './application/use-cases/update-billing-info/update-billing-info.use-case';
import { SubscriptionBillingInfoMapper } from './infrastructure/persistence/local/mappers/subscription-billing-info.mapper';
import { SubscriptionBillingInfoRecord } from './infrastructure/persistence/local/schema/subscription-billing-info.record';
import { GetCurrentPriceUseCase } from './application/use-cases/get-current-price/get-current-price.use-case';
import { GetMonthlyCreditLimitUseCase } from './application/use-cases/get-monthly-credit-limit/get-monthly-credit-limit.use-case';
import { ListUsageBasedSubscriptionOrgIdsUseCase } from './application/use-cases/list-usage-based-subscription-org-ids/list-usage-based-subscription-org-ids.use-case';
import { IsUsageBasedSubscriptionUseCase } from './application/use-cases/is-usage-based-subscription/is-usage-based-subscription.use-case';
import { UpdateStartDateUseCase } from './application/use-cases/update-start-date/update-start-date.use-case';
import { UpdateMonthlyCreditsUseCase } from './application/use-cases/update-monthly-credits/update-monthly-credits.use-case';
import { ChangeSubscriptionUseCase } from './application/use-cases/change-subscription/change-subscription.use-case';
import { SubscriptionFactory } from './application/services/subscription-factory.service';
import { SeatAllocationLock } from 'src/iam/subscriptions/application/ports/seat-allocation-lock.port';
import { PostgresSeatAllocationLock } from 'src/iam/subscriptions/infrastructure/persistence/local/postgres-seat-allocation-lock';
import { AssertSeatAvailableUseCase } from 'src/iam/subscriptions/application/use-cases/assert-seat-available/assert-seat-available.use-case';
import { UpdateSeatsWithAllocationLockUseCase } from 'src/iam/subscriptions/application/use-cases/update-seats-with-allocation-lock/update-seats-with-allocation-lock.use-case';
import { AcquireSeatAllocationLockUseCase } from 'src/iam/subscriptions/application/use-cases/acquire-seat-allocation-lock/acquire-seat-allocation-lock.use-case';
import { ResolveSubscriptionOverlapUseCase } from 'src/iam/subscriptions/application/use-cases/resolve-subscription-overlap/resolve-subscription-overlap.use-case';
import { SubscriptionAccessAdjustmentRecord } from 'src/iam/subscriptions/infrastructure/persistence/local/schema/subscription-access-adjustment.record';
import { SuperAdminSubscriptionOverlapController } from 'src/iam/subscriptions/presenters/http/super-admin-subscription-overlap.controller';
import { ProcessExpiredSubscriptionsUseCase } from 'src/iam/subscriptions/application/use-cases/process-expired-subscriptions/process-expired-subscriptions.use-case';
import { SubscriptionExpirySweepTask } from 'src/iam/subscriptions/infrastructure/tasks/subscription-expiry-sweep.task';
import { ApplySubscriptionSyncUseCase } from 'src/iam/subscriptions/application/use-cases/apply-subscription-sync/apply-subscription-sync.use-case';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SubscriptionRecord,
      SeatBasedSubscriptionRecord,
      UsageBasedSubscriptionRecord,
      SubscriptionBillingInfoRecord,
      SubscriptionAccessAdjustmentRecord,
    ]),
    forwardRef(() => UsersModule),
    forwardRef(() => InvitesModule),
  ],
  controllers: [
    SubscriptionsController,
    SuperAdminSubscriptionsController,
    SuperAdminSubscriptionOverlapController,
  ],
  providers: [
    {
      provide: SubscriptionRepository,
      useClass: LocalSubscriptionsRepository,
    },
    {
      provide: SeatAllocationLock,
      useClass: PostgresSeatAllocationLock,
    },
    SubscriptionMapper,
    SubscriptionResponseMapper,
    SubscriptionBillingInfoMapper,
    SubscriptionFactory,
    HasActiveSubscriptionUseCase,
    GetFirstAccessStartUseCase,
    GetActiveSubscriptionUseCase,
    GetLatestSubscriptionUseCase,
    ListOrgSubscriptionsUseCase,
    CreateSubscriptionUseCase,
    ChangeSubscriptionUseCase,
    CancelSubscriptionUseCase,
    UncancelSubscriptionUseCase,
    UpdateSeatsUseCase,
    UpdateBillingInfoUseCase,
    UpdateStartDateUseCase,
    UpdateMonthlyCreditsUseCase,
    GetCurrentPriceUseCase,
    GetMonthlyCreditLimitUseCase,
    ListUsageBasedSubscriptionOrgIdsUseCase,
    IsUsageBasedSubscriptionUseCase,
    AssertSeatAvailableUseCase,
    UpdateSeatsWithAllocationLockUseCase,
    AcquireSeatAllocationLockUseCase,
    ResolveSubscriptionOverlapUseCase,
    ProcessExpiredSubscriptionsUseCase,
    SubscriptionExpirySweepTask,
    ApplySubscriptionSyncUseCase,
  ],
  exports: [
    HasActiveSubscriptionUseCase,
    GetFirstAccessStartUseCase,
    GetActiveSubscriptionUseCase,
    CreateSubscriptionUseCase,
    UpdateSeatsUseCase,
    GetMonthlyCreditLimitUseCase,
    ListUsageBasedSubscriptionOrgIdsUseCase,
    IsUsageBasedSubscriptionUseCase,
    AssertSeatAvailableUseCase,
    AcquireSeatAllocationLockUseCase,
    ApplySubscriptionSyncUseCase,
  ],
})
export class SubscriptionsModule {}
