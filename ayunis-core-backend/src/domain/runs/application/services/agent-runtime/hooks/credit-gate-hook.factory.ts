import { AgentRuntimeError, type Hook } from '@ayunis/agent-runtime';
import { Injectable } from '@nestjs/common';
import { ApplicationError } from 'src/common/errors/base.error';
import type { RuntimeLanguageModelResolver } from 'src/domain/runs/application/services/agent-runtime/runtime-model.registry';
import type { Billing } from 'src/iam/quotas/application/models/billing.model';
import { TokenPricing } from 'src/iam/quotas/application/models/call-pricing.model';
import { AdmitPaidCallCommand } from 'src/iam/quotas/application/use-cases/admit-paid-call/admit-paid-call.command';
import { AdmitPaidCallUseCase } from 'src/iam/quotas/application/use-cases/admit-paid-call/admit-paid-call.use-case';

interface CreditGateHookParams {
  billing: Billing;
  resolveModel: RuntimeLanguageModelResolver;
}

@Injectable()
export class CreditGateHookFactory {
  constructor(private readonly admitPaidCallUseCase: AdmitPaidCallUseCase) {}

  create(params: CreditGateHookParams): Hook {
    return {
      name: 'ayunis-credit-gate',
      inheritToChildRuns: true,
      beforeModelCall: async (ctx) => {
        try {
          await this.admitPaidCallUseCase.execute(
            new AdmitPaidCallCommand(
              params.billing,
              TokenPricing.of(params.resolveModel(ctx.model)),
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
