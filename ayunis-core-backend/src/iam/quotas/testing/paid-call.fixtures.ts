import type { Provider } from '@nestjs/common';
import type { CollectCriticalUsageCommand } from 'src/domain/usage/application/use-cases/collect-critical-usage/collect-critical-usage.command';
import type { CollectCriticalUsageUseCase } from 'src/domain/usage/application/use-cases/collect-critical-usage/collect-critical-usage.use-case';
import type { InferencePrincipal } from 'src/iam/quotas/application/models/inference-principal.model';
import type { InferenceAdmissionGuard } from 'src/iam/quotas/application/services/inference-admission-guard.service';
import { PaidCallBilling } from 'src/iam/quotas/application/services/paid-call-billing.service';
import { AdmitPaidCallUseCase } from 'src/iam/quotas/application/use-cases/admit-paid-call/admit-paid-call.use-case';
import type { CheckFairUseQuery } from 'src/iam/quotas/application/use-cases/check-fair-use/check-fair-use.query';
import { CheckFairUseUseCase } from 'src/iam/quotas/application/use-cases/check-fair-use/check-fair-use.use-case';
import { EnsureCreditsAvailableUseCase } from 'src/iam/quotas/application/use-cases/ensure-credits-available/ensure-credits-available.use-case';
import { RecordPaidCallUseCase } from 'src/iam/quotas/application/use-cases/record-paid-call/record-paid-call.use-case';

export type PaidCallStep = 'fair-use' | 'admit' | 'record';

/**
 * The quotas billing use cases for other modules' specs: the real use cases
 * over stubbed fair-use, credit and usage edges. Until a spec replaces an
 * edge's implementation, each one passes and appends its step to `steps`;
 * a spec appends its own calls to the same log to prove their order.
 */
export interface PaidCallFixture {
  steps: string[];
  /** `CheckFairUseUseCase`. */
  fairUse: jest.Mock<Promise<void>, [CheckFairUseQuery]>;
  /** The credit check of `AdmitPaidCallUseCase` (paid calls only) and `EnsureCreditsAvailableUseCase`. */
  credits: jest.Mock<Promise<void>, [InferencePrincipal]>;
  /** The usage persistence of `RecordPaidCallUseCase`. */
  usage: jest.Mock<Promise<void>, [CollectCriticalUsageCommand]>;
  checkFairUse: CheckFairUseUseCase;
  ensureCreditsAvailable: EnsureCreditsAvailableUseCase;
  admitPaidCall: AdmitPaidCallUseCase;
  recordPaidCall: RecordPaidCallUseCase;
  providers: Provider[];
}

export function aPaidCallFixture(): PaidCallFixture {
  const steps: string[] = [];
  const log = (step: PaidCallStep) => (): Promise<void> => {
    steps.push(step);
    return Promise.resolve();
  };
  const fairUse = jest.fn<Promise<void>, [CheckFairUseQuery]>(log('fair-use'));
  const credits = jest.fn<Promise<void>, [InferencePrincipal]>(log('admit'));
  const usage = jest.fn<Promise<void>, [CollectCriticalUsageCommand]>(
    log('record'),
  );
  const admission = {
    ensureCreditsAvailable: credits,
  } as unknown as InferenceAdmissionGuard;
  const paidCalls = new PaidCallBilling(admission, {
    execute: usage,
  } as unknown as CollectCriticalUsageUseCase);
  const checkFairUse = {
    execute: fairUse,
  } as unknown as CheckFairUseUseCase;
  const ensureCreditsAvailable = new EnsureCreditsAvailableUseCase(admission);
  const admitPaidCall = new AdmitPaidCallUseCase(paidCalls);
  const recordPaidCall = new RecordPaidCallUseCase(paidCalls);
  return {
    steps,
    fairUse,
    credits,
    usage,
    checkFairUse,
    ensureCreditsAvailable,
    admitPaidCall,
    recordPaidCall,
    providers: [
      { provide: CheckFairUseUseCase, useValue: checkFairUse },
      {
        provide: EnsureCreditsAvailableUseCase,
        useValue: ensureCreditsAvailable,
      },
      { provide: AdmitPaidCallUseCase, useValue: admitPaidCall },
      { provide: RecordPaidCallUseCase, useValue: recordPaidCall },
    ],
  };
}
