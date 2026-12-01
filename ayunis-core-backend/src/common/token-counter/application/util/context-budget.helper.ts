import {
  estimatedTokens,
  type TokenEstimator,
  type ToolDescription,
} from '@ayunis/inference';

export const DEFAULT_CONTEXT_WINDOW_TOKENS = 200_000;

// An exact tokenizer still misses a little request framing; an estimate from
// another provider's tokenizer needs real headroom (AYC-1255).
const EXACT_TOKENIZER_SAFETY_RATIO = 0.97;
const ESTIMATED_TOKENIZER_SAFETY_RATIO = 0.9;

export interface BudgetModel {
  readonly contextWindowSize?: number;
}

export interface MessageBudgetParams {
  readonly instructions: string;
  readonly tools: readonly ToolDescription[];
  readonly model: BudgetModel;
  /** The provider's own estimator; the shared estimate applies without one. */
  readonly tokenEstimator?: TokenEstimator;
}

export type MessagePart =
  { readonly kind: 'text'; readonly text: string } | { readonly kind: 'image' };

export function getContextWindowTokens(contextWindowSize?: number): number {
  return contextWindowSize ?? DEFAULT_CONTEXT_WINDOW_TOKENS;
}

export function getTokenizerSafetyRatio(exact: boolean): number {
  return exact
    ? EXACT_TOKENIZER_SAFETY_RATIO
    : ESTIMATED_TOKENIZER_SAFETY_RATIO;
}

/**
 * The history budget of one model call: the window scaled by the tokenizer's
 * safety ratio, minus the instructions and tool schemas sent with every call.
 */
export function getMessageBudgetTokens(
  contextWindowTokens: number,
  fixedTokens: number,
  safetyRatio: number,
): number {
  return Math.max(
    0,
    Math.floor(contextWindowTokens * safetyRatio) - fixedTokens,
  );
}

export function budgetEstimator(
  tokenEstimator?: TokenEstimator,
): TokenEstimator {
  return tokenEstimator ?? estimatedTokens();
}

export function countFixedRequestTokens(
  request: Pick<MessageBudgetParams, 'instructions' | 'tools'>,
  estimator: TokenEstimator,
): number {
  return (
    estimator.countText(request.instructions) +
    estimator.countTools(request.tools)
  );
}

export function getMessageBudget(params: MessageBudgetParams): number {
  const estimator = budgetEstimator(params.tokenEstimator);
  return getMessageBudgetTokens(
    getContextWindowTokens(params.model.contextWindowSize),
    countFixedRequestTokens(params, estimator),
    getTokenizerSafetyRatio(estimator.exact),
  );
}

export function countMessageTokens(
  estimator: TokenEstimator,
  parts: readonly MessagePart[],
): number {
  return parts.reduce(
    (total, part) =>
      total +
      (part.kind === 'image'
        ? estimator.tokensPerImage
        : estimator.countText(part.text)),
    estimator.tokensPerMessage,
  );
}

// When the provider still rejects the request as too long, the retry drops
// history by the reported overflow plus this share of the window: the overflow
// is measured in the provider's tokens, the budget in ours.
const CONTEXT_OVERFLOW_RETRY_MARGIN_RATIO = 0.05;

// Applies when the rejection carries no token counts.
const CONTEXT_OVERFLOW_RETRY_FALLBACK_RATIO = 0.1;

export function getContextOverflowReductionTokens(
  contextWindowTokens: number,
  overflowTokens?: number,
): number {
  if (overflowTokens === undefined) {
    return Math.floor(
      contextWindowTokens * CONTEXT_OVERFLOW_RETRY_FALLBACK_RATIO,
    );
  }
  return (
    overflowTokens +
    Math.floor(contextWindowTokens * CONTEXT_OVERFLOW_RETRY_MARGIN_RATIO)
  );
}
