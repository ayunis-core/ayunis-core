interface TokenCosts {
  inputTokenCost?: number;
  outputTokenCost?: number;
}

interface TokenCostChanges {
  inputTokenCost?: number | null;
  outputTokenCost?: number | null;
}

/**
 * A price is set or cleared as a pair: a change that sets one needs a number
 * for both costs, while `null` for both clears it and omitting both keeps it.
 */
export function setsTokenPrice(changes: TokenCostChanges): boolean {
  const { inputTokenCost, outputTokenCost } = changes;
  const isSent = inputTokenCost !== undefined || outputTokenCost !== undefined;
  const isCleared = inputTokenCost === null && outputTokenCost === null;
  return isSent && !isCleared;
}

/**
 * Applies the token costs of a catalog model update: an omitted cost keeps the
 * stored one and `null` removes it, leaving the model unpriced.
 */
export function resolveTokenCosts(
  changes: TokenCostChanges,
  stored: TokenCosts,
): TokenCosts {
  return {
    inputTokenCost: resolveTokenCost(
      changes.inputTokenCost,
      stored.inputTokenCost,
    ),
    outputTokenCost: resolveTokenCost(
      changes.outputTokenCost,
      stored.outputTokenCost,
    ),
  };
}

function resolveTokenCost(
  change: number | null | undefined,
  stored: number | undefined,
): number | undefined {
  if (change === undefined) {
    return stored;
  }
  return change ?? undefined;
}
