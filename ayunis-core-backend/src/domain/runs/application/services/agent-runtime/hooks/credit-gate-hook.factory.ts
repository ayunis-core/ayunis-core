import { AgentRuntimeError, type Hook } from '@ayunis/agent-runtime';
import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import { ApplicationError } from 'src/common/errors/base.error';
import type { RuntimeLanguageModelResolver } from 'src/domain/runs/application/services/agent-runtime/runtime-model.registry';
import type { Billing } from 'src/iam/quotas/application/models/billing.model';
import { TokenPricing } from 'src/iam/quotas/application/models/call-pricing.model';
import { AdmitPaidCallCommand } from 'src/iam/quotas/application/use-cases/admit-paid-call/admit-paid-call.command';
import { AdmitPaidCallUseCase } from 'src/iam/quotas/application/use-cases/admit-paid-call/admit-paid-call.use-case';
import { CheckFairUseQuery } from 'src/iam/quotas/application/use-cases/check-fair-use/check-fair-use.query';
import { CheckFairUseUseCase } from 'src/iam/quotas/application/use-cases/check-fair-use/check-fair-use.use-case';
import { FairUseCheckpoint } from 'src/iam/quotas/domain/fair-use-checkpoint';

interface CreditGateHookParams {
  billing: Billing;
  /** The run's user, whose fair-use windows cap the run. */
  principal: { userId: UUID; orgId: UUID };
  resolveModel: RuntimeLanguageModelResolver;
}

/**
 * Admits every model call of a chat run, including sub-agents: the credits
 * and the fair-use ceiling a run in progress may reach.
 */
@Injectable()
export class CreditGateHookFactory {
  constructor(
    private readonly admitPaidCallUseCase: AdmitPaidCallUseCase,
    private readonly checkFairUseUseCase: CheckFairUseUseCase,
  ) {}

  create(params: CreditGateHookParams): Hook {
    return {
      name: 'ayunis-credit-gate',
      inheritToChildRuns: true,
      beforeModelCall: async (ctx) => {
        const pricing = TokenPricing.of(params.resolveModel(ctx.model));
        try {
          await this.admitPaidCallUseCase.execute(
            new AdmitPaidCallCommand(params.billing, pricing),
          );
          await this.checkFairUseUseCase.execute(
            new CheckFairUseQuery(
              params.principal,
              pricing,
              FairUseCheckpoint.IN_RUN,
            ),
          );
        } catch (error) {
          if (!(error instanceof ApplicationError)) throw error;
          throw new AgentRuntimeError(error.code, error.message, {
            details: { ...error.metadata, modelTurn: ctx.turn },
            cause: error,
          });
        }
      },
    };
  }
}
