import {
  RunAbortedError,
  type FinishReason,
  type ModelProvider,
  type ProviderRequest,
  type Usage,
} from '@ayunis/agent-runtime';
import { Injectable } from '@nestjs/common';
import { randomUUID, type UUID } from 'crypto';
import type { LanguageModel } from 'src/domain/models/domain/models/language.model';
import type { ModelMode } from 'src/domain/models/domain/value-objects/model-mode.enum';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import type { Billing } from 'src/iam/quotas/application/models/billing.model';
import { TokenPricing } from 'src/iam/quotas/application/models/call-pricing.model';
import { AdmitPaidCallCommand } from 'src/iam/quotas/application/use-cases/admit-paid-call/admit-paid-call.command';
import { AdmitPaidCallUseCase } from 'src/iam/quotas/application/use-cases/admit-paid-call/admit-paid-call.use-case';
import { CheckFairUseQuery } from 'src/iam/quotas/application/use-cases/check-fair-use/check-fair-use.query';
import { CheckFairUseUseCase } from 'src/iam/quotas/application/use-cases/check-fair-use/check-fair-use.use-case';
import { RecordPaidCallCommand } from 'src/iam/quotas/application/use-cases/record-paid-call/record-paid-call.command';
import { RecordPaidCallUseCase } from 'src/iam/quotas/application/use-cases/record-paid-call/record-paid-call.use-case';
import { FairUseCheckpoint } from 'src/iam/quotas/domain/fair-use-checkpoint';

/** Ends a summary call that never finishes, so the run can trim instead. */
const SUMMARY_TIMEOUT_MS = 600_000;

export interface ConversationSummaryCall {
  /** The run's own provider and model. */
  provider: ModelProvider;
  model: LanguageModel;
  principal: { userId: UUID; orgId: UUID };
  mode: ModelMode | null;
  request: Omit<ProviderRequest, 'signal'>;
  signal?: AbortSignal;
}

interface SummaryResponse {
  text: string;
  usage: Usage;
  finishReason: FinishReason;
}

/**
 * Writes a conversation summary as one paid call outside the runtime loop:
 * admitted like every model call of the run, including the fair-use
 * ceiling, and recorded as usage of the run's model for the run's user.
 * Throws when there is no usable summary. A paid call that reports no usage
 * does not hand out its result, or the budget its admission checked would
 * never be charged.
 */
@Injectable()
export class ConversationSummarizer {
  constructor(
    private readonly admitPaidCallUseCase: AdmitPaidCallUseCase,
    private readonly recordPaidCallUseCase: RecordPaidCallUseCase,
    private readonly checkFairUseUseCase: CheckFairUseUseCase,
  ) {}

  async summarize(call: ConversationSummaryCall): Promise<string> {
    const pricing = TokenPricing.of(call.model);
    await this.admitPaidCallUseCase.execute(
      new AdmitPaidCallCommand(billingOf(call), pricing),
    );
    await this.checkFairUseUseCase.execute(
      new CheckFairUseQuery(call.principal, pricing, FairUseCheckpoint.IN_RUN),
    );
    const response: SummaryResponse = {
      text: '',
      usage: {},
      finishReason: null,
    };
    try {
      await streamInto(response, call.provider, {
        ...call.request,
        signal: summarySignal(call.signal),
      });
    } finally {
      await this.recordUsage(call, response.usage);
    }
    if (call.signal?.aborted) throw new RunAbortedError();
    return summaryOf(response, call.model);
  }

  private async recordUsage(
    call: ConversationSummaryCall,
    usage: Usage,
  ): Promise<void> {
    if (!hasReportedUsage(usage)) return;
    await this.recordPaidCallUseCase.execute(
      new RecordPaidCallCommand({
        billing: billingOf(call),
        pricing: TokenPricing.of(call.model),
        quantities: {
          inputTokens:
            (usage.inputTokens ?? 0) +
            (usage.cacheReadInputTokens ?? 0) +
            (usage.cacheWriteInputTokens ?? 0),
          outputTokens: usage.outputTokens ?? 0,
        },
        missingUsage: () =>
          new Error('The paid summary call reported no usage'),
        requestId: randomUUID(),
        mode: call.mode,
        executionPath: 'agent_runtime',
      }),
    );
  }
}

function billingOf({ principal }: ConversationSummaryCall): Billing {
  return {
    organizationId: principal.orgId,
    attribution: Attribution.user(principal.userId),
    category: UsageCategory.CHAT,
  };
}

async function streamInto(
  response: SummaryResponse,
  provider: ModelProvider,
  request: ProviderRequest,
): Promise<void> {
  for await (const chunk of provider.stream(request)) {
    if (chunk.textDelta) response.text += chunk.textDelta;
    if (chunk.usage) response.usage = { ...response.usage, ...chunk.usage };
    if (chunk.finishReason) response.finishReason = chunk.finishReason;
  }
}

function summarySignal(signal?: AbortSignal): AbortSignal {
  const timeout = AbortSignal.timeout(SUMMARY_TIMEOUT_MS);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}

function summaryOf(response: SummaryResponse, model: LanguageModel): string {
  if (!hasReportedUsage(response.usage) && model.consumesCredits) {
    throw new Error('The paid summary call reported no usage');
  }
  // A summary cut off at the output limit misses its end.
  if (response.finishReason === 'length') {
    throw new Error('The summary reached the output token limit');
  }
  const summary = response.text.trim();
  if (!summary) throw new Error('The model returned an empty summary');
  return summary;
}

function hasReportedUsage(usage: Usage): boolean {
  return [
    usage.inputTokens,
    usage.outputTokens,
    usage.cacheReadInputTokens,
    usage.cacheWriteInputTokens,
  ].some((count) => count !== undefined);
}
