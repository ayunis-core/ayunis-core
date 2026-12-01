import type {
  BeforeModelTurnContext,
  Hook,
  RunContext,
} from '@ayunis/agent-runtime';
import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import {
  budgetEstimator,
  countFixedRequestTokens,
  countMessageTokens,
  getMessageBudget,
} from 'src/common/token-counter/application/util/context-budget.helper';
import type { LanguageModel } from 'src/domain/models/domain/models/language.model';
import {
  COMPACTION_FAILED_EVENT,
  COMPACTION_FINISHED_EVENT,
  COMPACTION_STARTED_EVENT,
  type FinishedCompaction,
} from 'src/domain/runs/application/agent-runtime/compaction-events';
import {
  cutMessageId,
  historyTokens,
  isCompactionDue,
  planCompaction,
  summaryMessage,
  summaryRequest,
  type CompactionBudget,
  type CompactionPlan,
} from 'src/domain/runs/application/agent-runtime/context-compaction.policy';
import { measuredContextTokens } from 'src/domain/runs/application/agent-runtime/hooks/context-size-hook.factory';
import { toRuntimeBudgetParts } from 'src/domain/runs/application/agent-runtime/runtime-message-parts.helper';
import { ConversationSummarizer } from 'src/domain/runs/application/services/conversation-summarizer.service';
import type { Thread } from 'src/domain/threads/domain/thread.entity';
import type { InferencePrincipal } from 'src/iam/quotas/application/services/inference-admission-guard.service';

interface ContextCompactionHookParams {
  /** Its messages grow with everything the run persists. */
  thread: Thread;
  /** The thread's last measured context size when the run was assembled. */
  contextTokens: number;
  model: LanguageModel;
  principal: InferencePrincipal;
  signal?: AbortSignal;
}

interface CompactionState {
  /** Unknown before the first measurement and right after a compaction. */
  measuredTokens?: number;
  /** After a failure, trimming handles the rest of the run. */
  failed: boolean;
}

interface Compaction extends CompactionPlan {
  readonly budget: CompactionBudget;
  readonly lastCompactedMessageId: UUID;
}

const COMPACTION_STATE = Symbol('ayunis:contextCompaction');

/**
 * Replaces the older history with a summary written by the run's own model
 * once the history passes the compaction threshold. Runs before the context
 * budget hook, which trims whatever still exceeds the budget, including the
 * whole history when the compaction fails.
 */
@Injectable()
export class ContextCompactionHookFactory {
  private readonly logger = new Logger(ContextCompactionHookFactory.name);

  constructor(private readonly summarizer: ConversationSummarizer) {}

  create(params: ContextCompactionHookParams): Hook {
    return {
      name: 'ayunis-context-compaction',
      // The thread's size does not describe a child run's context.
      inheritToChildRuns: false,
      beforeModelTurn: (ctx) => this.compactIfDue(ctx, params),
      afterModelCall: (ctx) => {
        const measured = measuredContextTokens(ctx.outcome.usage);
        if (!measured) return;
        compactionState(ctx.context, params).measuredTokens = measured;
      },
    };
  }

  private async compactIfDue(
    ctx: BeforeModelTurnContext,
    params: ContextCompactionHookParams,
  ): Promise<void> {
    const state = compactionState(ctx.context, params);
    if (state.failed) return;
    const budget = compactionBudget(ctx, params.model);
    const tokens = historyTokens(ctx.messages, state.measuredTokens, budget);
    if (!isCompactionDue(tokens, budget)) return;
    const plan = planCompaction(ctx.messages, budget);
    if (!plan) return;
    const lastCompactedMessageId = cutMessageId(
      params.thread.messages,
      plan.keptUserTurns,
    );
    if (!lastCompactedMessageId) return;
    await this.compact(ctx, params, {
      ...plan,
      budget,
      lastCompactedMessageId,
    });
  }

  private async compact(
    ctx: BeforeModelTurnContext,
    params: ContextCompactionHookParams,
    compaction: Compaction,
  ): Promise<void> {
    const state = compactionState(ctx.context, params);
    ctx.emit({ name: COMPACTION_STARTED_EVENT, data: {} });
    try {
      const summary = await this.summarize(ctx, params, compaction);
      const finished: FinishedCompaction = {
        summary,
        lastCompactedMessageId: compaction.lastCompactedMessageId,
      };
      ctx.emit({ name: COMPACTION_FINISHED_EVENT, data: finished });
      ctx.transformMessages((messages) => [
        summaryMessage(summary),
        ...messages.slice(compaction.compacted.length),
      ]);
      state.measuredTokens = undefined;
      this.logger.log(
        {
          threadId: params.thread.id,
          compactedMessages: compaction.compacted.length,
          keptUserTurns: compaction.keptUserTurns,
        },
        'Compacted the thread history',
      );
    } catch (error) {
      state.failed = true;
      ctx.emit({ name: COMPACTION_FAILED_EVENT, data: {} });
      this.logFailure(error, params);
    }
  }

  private summarize(
    ctx: BeforeModelTurnContext,
    params: ContextCompactionHookParams,
    compaction: Compaction,
  ): Promise<string> {
    const request = summaryRequest({
      instructions: ctx.instructions,
      tools: ctx.tools,
      compacted: compaction.compacted,
      budget: compaction.budget,
    });
    if (!request) {
      throw new Error('No compacted turn fits the summarizer context window');
    }
    return this.summarizer.summarize({
      provider: ctx.model,
      model: params.model,
      principal: params.principal,
      mode: params.thread.mode,
      request,
      signal: params.signal,
    });
  }

  private logFailure(
    error: unknown,
    params: ContextCompactionHookParams,
  ): void {
    const context = {
      threadId: params.thread.id,
      error: error instanceof Error ? error.message : String(error),
    };
    if (params.signal?.aborted) {
      this.logger.log(context, 'Compaction cancelled with the run');
      return;
    }
    this.logger.warn(context, 'Compaction failed; trimming the history');
  }
}

function compactionBudget(
  ctx: BeforeModelTurnContext,
  model: LanguageModel,
): CompactionBudget {
  const estimator = budgetEstimator(ctx.model.tokenEstimator);
  const request = {
    instructions: ctx.instructions,
    tools: ctx.tools,
    model,
    tokenEstimator: ctx.model.tokenEstimator,
  };
  return {
    budgetTokens: getMessageBudget(request),
    fixedTokens: countFixedRequestTokens(request, estimator),
    countTokens: (message) =>
      countMessageTokens(estimator, toRuntimeBudgetParts(message)),
  };
}

function compactionState(
  context: RunContext,
  params: ContextCompactionHookParams,
): CompactionState {
  const existing = context.get<CompactionState>(COMPACTION_STATE);
  if (existing) return existing;
  const state: CompactionState = {
    measuredTokens: params.contextTokens || undefined,
    failed: false,
  };
  context.set(COMPACTION_STATE, state);
  return state;
}
