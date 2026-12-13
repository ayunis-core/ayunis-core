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
    if (!requiresReportedUsage(ctx.outcome)) return true;
    if (!endedByConsumer(ctx.outcome)) return false;
    if (!pricing.isPaid) return true;
    // The run is already over for the user, so failing the hook would only
    // turn a closed tab into an incident without recovering the usage.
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
      'Usage unknown for a model call the consumer ended',
    );
    return true;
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

function requiresReportedUsage(outcome: ModelCallOutcome): boolean {
  if (outcome.providerConsumptionStarted || outcome.outputState === 'final') {
    return true;
  }
  // Azure can report a token rate limit on an already-open stream. The request
  // was refused before inference, so there is no usage to account for and the
  // call stays retryable.
  return (
    outcome.type === 'provider_failure' &&
    outcome.providerFailure.stage === 'stream_consumption' &&
    outcome.providerFailure.kind !== 'rate_limit'
  );
}
