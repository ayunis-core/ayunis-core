import type { AfterModelCallContext, Hook } from '@ayunis/agent-runtime';
import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import type { LanguageModel } from 'src/domain/models/domain/models/language.model';
import type { ModelMode } from 'src/domain/models/domain/value-objects/model-mode.enum';
import type { RuntimeLanguageModelResolver } from 'src/domain/runs/application/services/agent-runtime/runtime-model.registry';
import type { Billing } from 'src/iam/quotas/application/models/billing.model';
import {
  TokenPricing,
  type TokenQuantities,
} from 'src/iam/quotas/application/models/call-pricing.model';
import { RecordPaidCallCommand } from 'src/iam/quotas/application/use-cases/record-paid-call/record-paid-call.command';
import { RecordPaidCallUseCase } from 'src/iam/quotas/application/use-cases/record-paid-call/record-paid-call.use-case';

type ModelCallOutcome = AfterModelCallContext['outcome'];

@Injectable()
export class UsageHookFactory {
  private readonly logger = new Logger(UsageHookFactory.name);

  constructor(private readonly recordPaidCallUseCase: RecordPaidCallUseCase) {}

  create(params: {
    billing: Billing;
    resolveModel: RuntimeLanguageModelResolver;
    mode: ModelMode | null;
  }): Hook {
    return {
      name: 'ayunis-usage',
      inheritToChildRuns: true,
      afterModelCallFailureMode: 'critical',
      afterModelCall: async (ctx) => {
        const model = params.resolveModel(ctx.model);
        const pricing = TokenPricing.of(model);
        const tokens = reportedTokensOf(ctx.outcome.usage);
        if (!tokens && this.isMissingUsageExcused(ctx, model, pricing)) return;
        await this.recordPaidCallUseCase.execute(
          new RecordPaidCallCommand({
            billing: params.billing,
            pricing,
            quantities: tokens,
            missingUsage: () =>
              new Error('Paid model call completed without reporting usage'),
            requestId: ctx.modelCallId as UUID,
            mode: params.mode,
            executionPath: 'agent_runtime',
          }),
        );
      },
    };
  }

  private isMissingUsageExcused(
    ctx: AfterModelCallContext,
    model: LanguageModel,
    pricing: TokenPricing,
  ): boolean {
    if (!ctx.outcome.providerConsumptionStarted) {
      // Nothing arrived, so nothing was paid for that the user got. Failing the
      // hook would end the run before the runtime's retry (AYC-1449).
      if (pricing.isPaid && reachedInference(ctx.outcome)) {
        this.warnUsageUnknown(
          ctx,
          model,
          'Usage unknown for a model call that returned nothing',
        );
      }
      return true;
    }
    if (!endedByConsumer(ctx.outcome)) return false;
    if (!pricing.isPaid) return true;
    // The run is already over for the user, so failing the hook would only
    // turn a closed tab into an incident without recovering the usage.
    this.warnUsageUnknown(
      ctx,
      model,
      'Usage unknown for a model call the consumer ended',
    );
    return true;
  }

  private warnUsageUnknown(
    ctx: AfterModelCallContext,
    model: LanguageModel,
    message: string,
  ): void {
    this.logger.warn(
      {
        execution_path: 'agent_runtime',
        modelCallId: ctx.modelCallId,
        provider: model.provider,
        model: model.name,
        trigger: ctx.trigger,
        callSequence: ctx.callSequence,
        outcome: ctx.outcome.type,
        providerConsumptionStarted: ctx.outcome.providerConsumptionStarted,
        producedOutput: ctx.outcome.producedOutput,
      },
      message,
    );
  }
}

function reportedTokensOf(
  usage: ModelCallOutcome['usage'],
): TokenQuantities | null {
  const reported = [
    usage.inputTokens,
    usage.outputTokens,
    usage.cacheReadInputTokens,
    usage.cacheWriteInputTokens,
  ].some((value) => value !== undefined);
  if (!reported) return null;
  return {
    inputTokens:
      (usage.inputTokens ?? 0) +
      (usage.cacheReadInputTokens ?? 0) +
      (usage.cacheWriteInputTokens ?? 0),
    outputTokens: usage.outputTokens ?? 0,
  };
}

function endedByConsumer(outcome: ModelCallOutcome): boolean {
  return outcome.type === 'consumer_abandoned' || outcome.type === 'aborted';
}

/**
 * Whether the provider may have started, and billed, the inference of a call
 * that returned nothing. Not when it refused the request: before opening the
 * stream, or with a rate limit on the open one, as Azure does.
 */
function reachedInference(outcome: ModelCallOutcome): boolean {
  if (outcome.type === 'provider_failure') {
    return (
      outcome.providerFailure.stage === 'stream_consumption' &&
      outcome.providerFailure.kind !== 'rate_limit'
    );
  }
  return outcome.type === 'rejected';
}
