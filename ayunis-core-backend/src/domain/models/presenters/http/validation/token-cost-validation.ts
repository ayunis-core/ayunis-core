interface TokenCostFields {
  inputTokenCost?: number | null;
  outputTokenCost?: number | null;
}

// A price is set or cleared as a pair: once either cost is sent, both must be
// numbers, unless both are null, which clears the price.
export function mustValidateTokenCosts(o: TokenCostFields): boolean {
  const isSent =
    o.inputTokenCost !== undefined || o.outputTokenCost !== undefined;
  const isCleared = o.inputTokenCost === null && o.outputTokenCost === null;
  return isSent && !isCleared;
}
