import type { Message as InferenceMessage } from '@ayunis/inference';
import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import {
  budgetEstimator,
  countMessageTokens,
  getMessageBudget,
  type MessageBudgetParams,
} from 'src/common/token-counter/application/util/context-budget.helper';
import type { Message } from 'src/domain/messages/domain/message.entity';
import type { ToolSchema } from 'src/domain/models/domain/value-objects/tool-schema';
import { MapMessagesToInferenceCommand } from 'src/domain/messages/application/use-cases/map-messages-to-inference/map-messages-to-inference.command';
import { MapMessagesToInferenceUseCase } from 'src/domain/messages/application/use-cases/map-messages-to-inference/map-messages-to-inference.use-case';
import { RunContextBudgetExceededError } from 'src/domain/runs/application/runs.errors';
import { isCompactionSummaryMessage } from 'src/domain/runs/application/util/agent-runtime/compacted-history.util';
import { selectCompleteTurns } from 'src/domain/runs/application/util/agent-runtime/complete-turn-selector.util';

/**
 * The compaction hook summarizes what trimming would drop, so the history
 * reaches past the message budget: the summarizer reads up to one budget
 * before the kept turns, which take at most another. Older turns could never
 * be summarized, and the trim hook cuts whatever the hook leaves over budget.
 */
const LOADED_HISTORY_BUDGETS = 2;

interface MaterializeRuntimeHistoryParams {
  messages: readonly Message[];
  orgId: UUID;
  backendTools: readonly ToolSchema[];
  /** The model call the history is for; its budget is the hook's budget. */
  request: MessageBudgetParams;
}

@Injectable()
export class RuntimeHistoryMaterializer {
  constructor(
    private readonly mapMessagesToInferenceUseCase: MapMessagesToInferenceUseCase,
  ) {}

  async materialize(
    params: MaterializeRuntimeHistoryParams,
  ): Promise<InferenceMessage[]> {
    const estimator = budgetEstimator(params.request.tokenEstimator);
    const messages = loadedHistory(
      params.messages,
      getMessageBudget(params.request),
      (message) => countMessageTokens(estimator, message.toBudgetParts()),
    );
    return this.mapMessagesToInferenceUseCase.execute(
      new MapMessagesToInferenceCommand(
        messages,
        params.orgId,
        params.backendTools,
      ),
    );
  }
}

/**
 * The newest turns within the loaded budgets, of which the newest turn alone
 * must fit one. A stored summary stays in front of them, since it stands in
 * for everything before its cut.
 */
function loadedHistory(
  messages: readonly Message[],
  budgetTokens: number,
  countTokens: (message: Message) => number,
): Message[] {
  const newest = selectCompleteTurns(messages, {
    maxTokens: budgetTokens,
    maxTurns: 1,
    countTokens,
  });
  if (newest.messages.length === 0) {
    throw new RunContextBudgetExceededError();
  }
  const [first, ...rest] = messages;
  const summary = isCompactionSummaryMessage(first) ? [first] : [];
  const { messages: turns } = selectCompleteTurns(
    summary.length > 0 ? rest : messages,
    { maxTokens: budgetTokens * LOADED_HISTORY_BUDGETS, countTokens },
  );
  return [...summary, ...turns];
}
