import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsageModule } from 'src/domain/usage/usage.module';
import { CreditLimitsModule } from 'src/iam/credit-limits/credit-limits.module';
import { PlatformConfigModule } from 'src/iam/platform-config/platform-config.module';
import { SubscriptionsModule } from 'src/iam/subscriptions/subscriptions.module';
import { TrialsModule } from 'src/iam/trials/trials.module';
import { UsageQuotaRecord } from './infrastructure/persistence/postgres/schema/usage-quota.record';
import { UsageQuotaRepositoryPort } from './application/ports/usage-quota.repository.port';
import { UsageQuotaRepository } from './infrastructure/persistence/postgres/usage-quota.repository';
import { ApiKeyCreditLimitGuardService } from './application/services/api-key-credit-limit-guard.service';
import { CreditBudgetGuardService } from './application/services/credit-budget-guard.service';
import { CreditLimitGuardService } from './application/services/credit-limit-guard.service';
import { InferenceAdmissionGuard } from './application/services/inference-admission-guard.service';
import { PaidCallBilling } from './application/services/paid-call-billing.service';
import { QuotaLimitResolverService } from './application/services/quota-limit-resolver.service';
import { TrialCreditGuardService } from './application/services/trial-credit-guard.service';
import { CheckQuotaUseCase } from './application/use-cases/check-quota/check-quota.use-case';
import { CheckFairUseUseCase } from './application/use-cases/check-fair-use/check-fair-use.use-case';
import { EnsureCreditsAvailableUseCase } from './application/use-cases/ensure-credits-available/ensure-credits-available.use-case';
import { AdmitPaidCallUseCase } from './application/use-cases/admit-paid-call/admit-paid-call.use-case';
import { RecordPaidCallUseCase } from './application/use-cases/record-paid-call/record-paid-call.use-case';

@Module({
  imports: [
    TypeOrmModule.forFeature([UsageQuotaRecord]),
    PlatformConfigModule,
    SubscriptionsModule,
    TrialsModule,
    UsageModule,
    CreditLimitsModule,
  ],
  providers: [
    {
      provide: UsageQuotaRepositoryPort,
      useClass: UsageQuotaRepository,
    },
    QuotaLimitResolverService,
    CheckQuotaUseCase,
    CreditBudgetGuardService,
    CreditLimitGuardService,
    ApiKeyCreditLimitGuardService,
    TrialCreditGuardService,
    InferenceAdmissionGuard,
    PaidCallBilling,
    CheckFairUseUseCase,
    EnsureCreditsAvailableUseCase,
    AdmitPaidCallUseCase,
    RecordPaidCallUseCase,
  ],
  exports: [
    CheckQuotaUseCase,
    CheckFairUseUseCase,
    EnsureCreditsAvailableUseCase,
    AdmitPaidCallUseCase,
    RecordPaidCallUseCase,
    InferenceAdmissionGuard,
    PaidCallBilling,
  ],
})
export class QuotasModule {}
