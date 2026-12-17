import { Module } from '@nestjs/common';
import { UsageModule } from 'src/domain/usage/usage.module';
import { CreditLimitsModule } from 'src/iam/credit-limits/credit-limits.module';
import { PlatformConfigModule } from 'src/iam/platform-config/platform-config.module';
import { SubscriptionsModule } from 'src/iam/subscriptions/subscriptions.module';
import { TrialsModule } from 'src/iam/trials/trials.module';
import { ApiKeyCreditLimitGuardService } from './application/services/api-key-credit-limit-guard.service';
import { CreditBudgetGuardService } from './application/services/credit-budget-guard.service';
import { CreditLimitGuardService } from './application/services/credit-limit-guard.service';
import { InferenceAdmissionGuard } from './application/services/inference-admission-guard.service';
import { PaidCallBilling } from './application/services/paid-call-billing.service';
import { TrialCreditGuardService } from './application/services/trial-credit-guard.service';
import { CheckFairUseUseCase } from './application/use-cases/check-fair-use/check-fair-use.use-case';
import { EnsureCreditsAvailableUseCase } from './application/use-cases/ensure-credits-available/ensure-credits-available.use-case';
import { AdmitPaidCallUseCase } from './application/use-cases/admit-paid-call/admit-paid-call.use-case';
import { RecordPaidCallUseCase } from './application/use-cases/record-paid-call/record-paid-call.use-case';

@Module({
  imports: [
    PlatformConfigModule,
    SubscriptionsModule,
    TrialsModule,
    UsageModule,
    CreditLimitsModule,
  ],
  providers: [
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
    CheckFairUseUseCase,
    EnsureCreditsAvailableUseCase,
    AdmitPaidCallUseCase,
    RecordPaidCallUseCase,
  ],
})
export class QuotasModule {}
