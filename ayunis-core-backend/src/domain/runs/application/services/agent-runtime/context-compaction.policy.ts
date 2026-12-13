import type { Message, ProviderRequest, Tool } from '@ayunis/agent-runtime';
import type { UUID } from 'crypto';
import type { Message as ThreadMessage } from 'src/domain/messages/domain/message.entity';
import { MessageRole } from 'src/domain/messages/domain/value-objects/message-role.object';
import { CONVERSATION_SUMMARY_PROMPT } from 'src/domain/runs/application/models/conversation-summary-prompt.model';
import {
  compactionSummaryText,
  isCompactionSummaryText,
} from 'src/domain/runs/application/util/agent-runtime/compacted-history.util';
import { selectCompleteTurns } from 'src/domain/runs/application/util/agent-runtime/complete-turn-selector.util';

/** A history past this share of the message budget is compacted. */
export const COMPACTION_TRIGGER_RATIO = 0.8;

/**
 * The turns kept after a compaction and the summary together take about half
 * the budget, so the run does not compact again right away.
 */
const KEPT_HISTORY_RATIO = 0.4;
const SUMMARY_RATIO = 0.1;

/**
 * Room for the summary in the summarizer's context window, at most. The
 * Anthropic providers send `max_tokens` 16,384 with every call and the API
 * rejects a request whose input and `max_tokens` exceed the window, which the
 * message budget's tokenizer headroom alone does not cover.
 */
const MAX_SUMMARY_OUTPUT_TOKENS = 16_384;

type CountTokens = (message: Message) => number;

export interface CompactionBudget {
  /** The message budget of the run's model calls. */
  readonly budgetTokens: number;
  /** The instructions and tool schemas sent with every call. */
  readonly fixedTokens: number;
  readonly countTokens: CountTokens;
}

export interface CompactionPlan {
  /** The messages the summary replaces, from the start of the history. */
  readonly compacted: readonly Message[];
  /** The user turns that follow the summary. */
  readonly keptUserTurns: number;
}

/**
 * The size of the history. A measurement covers the request up to and
 * including the assistant message it returned, so only what follows that
 * message is estimated. Without a measurement, all of it is estimated.
 */
export function historyTokens(
  messages: readonly Message[],
  measuredTokens: number | undefined,
  budget: CompactionBudget,
): number {
  const estimate = (part: readonly Message[]): number =>
    part.reduce((total, message) => total + budget.countTokens(message), 0);
  if (!measuredTokens) return estimate(messages);
  const lastAnswer = messages.findLastIndex(
    (message) => message.role === 'assistant',
  );
  return (
    Math.max(0, measuredTokens - budget.fixedTokens) +
    estimate(messages.slice(lastAnswer + 1))
  );
}

export function isCompactionDue(
  tokens: number,
  budget: CompactionBudget,
): boolean {
  return tokens > budget.budgetTokens * COMPACTION_TRIGGER_RATIO;
}

/**
 * Keeps the newest complete turns within their share of the budget, or the
 * latest turn alone when it exceeds that share, and compacts everything
 * before them. A turn is never split, so a tool call stays with its result.
 * Undefined when there is nothing but an earlier summary to compact.
 */
export function planCompaction(
  messages: readonly Message[],
  budget: CompactionBudget,
): CompactionPlan | undefined {
  const kept = keptTurns(
    messages,
    Math.floor(budget.budgetTokens * KEPT_HISTORY_RATIO),
    budget.countTokens,
  );
  const compacted = messages.slice(0, messages.length - kept.length);
  if (!compacted.some((message) => isUserTurn(message))) return undefined;
  return {
    compacted,
    keptUserTurns: kept.filter((message) => message.role === 'user').length,
  };
}

/**
 * The persisted message right before the first kept user turn. A run adds no
 * user messages, so the kept user turns are the thread's newest ones.
 */
export function cutMessageId(
  threadMessages: readonly ThreadMessage[],
  keptUserTurns: number,
): UUID | undefined {
  let seen = 0;
  for (let index = threadMessages.length - 1; index > 0; index--) {
    if (threadMessages[index].role !== MessageRole.USER) continue;
    seen += 1;
    if (seen === keptUserTurns) return threadMessages[index - 1].id;
  }
  return undefined;
}

/**
 * The compacted history followed by the summary prompt, with the run's
 * instructions and tools. Tool calls in the history stay valid for every
 * provider, and the request shares the chat's cached prefix. When the history
 * exceeds the summarizer's window, its oldest turns are dropped, but not an
 * earlier summary, which stands in for everything before them.
 */
export function summaryRequest(params: {
  instructions: string;
  tools: readonly Tool[];
  compacted: readonly Message[];
  budget: CompactionBudget;
}): Omit<ProviderRequest, 'signal'> | undefined {
  const { countTokens, budgetTokens } = params.budget;
  const prompt: Message = {
    role: 'user',
    content: [{ type: 'text', text: CONVERSATION_SUMMARY_PROMPT }],
  };
  const outputTokens = Math.min(
    MAX_SUMMARY_OUTPUT_TOKENS,
    Math.floor(budgetTokens * SUMMARY_RATIO),
  );
  const [first, ...rest] = params.compacted;
  const earlier = isCompactionSummary(first) ? [first] : [];
  const { messages } = selectCompleteTurns(
    earlier.length > 0 ? rest : params.compacted,
    {
      maxTokens:
        budgetTokens -
        countTokens(prompt) -
        outputTokens -
        earlier.reduce((total, message) => total + countTokens(message), 0),
      countTokens,
    },
  );
  if (messages.length === 0) return undefined;
  return {
    instructions: params.instructions,
    tools: params.tools.map(({ name, description, parameters }) => ({
      name,
      description,
      parameters,
    })),
    messages: [...earlier, ...messages, prompt],
  };
}

export function summaryMessage(summary: string): Message {
  return {
    role: 'user',
    content: [{ type: 'text', text: compactionSummaryText(summary) }],
  };
}

function keptTurns(
  messages: readonly Message[],
  maxTokens: number,
  countTokens: CountTokens,
): Message[] {
  const kept = selectCompleteTurns(messages, { maxTokens, countTokens });
  if (kept.messages.length > 0) return kept.messages;
  return selectCompleteTurns(messages, {
    maxTokens: Infinity,
    maxTurns: 1,
    countTokens,
  }).messages;
}

function isUserTurn(message: Message): boolean {
  return message.role === 'user' && !isCompactionSummary(message);
}

function isCompactionSummary(message: Message | undefined): boolean {
  if (message?.role !== 'user') return false;
  const first = message.content.at(0);
  return first?.type === 'text' && isCompactionSummaryText(first.text);
}
