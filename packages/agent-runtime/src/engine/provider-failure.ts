import { AgentRuntimeError, ProviderError } from '../contracts/errors';
import { ModelProviderError } from '../contracts/provider';
import type { ProviderFailureFacts } from '../contracts/provider';
import { IdleTimeoutError, type ModelCallScope } from './model-call-scope';

export const providerFailure = (
  error: unknown,
  scope: ModelCallScope,
  consumptionStarted: boolean,
): { error: AgentRuntimeError; facts: ProviderFailureFacts } => {
  if (error instanceof ModelProviderError) {
    const facts = factsFromProviderError(error);
    return {
      error: new ProviderError(error.message, error, facts),
      facts,
    };
  }
  const stage = consumptionStarted
    ? 'stream_consumption'
    : 'stream_establishment';
  if (error instanceof IdleTimeoutError || scope.source === 'idle') {
    const idleError =
      error instanceof IdleTimeoutError
        ? error
        : new IdleTimeoutError(scope.idleTimeoutMs);
    const facts: ProviderFailureFacts = {
      kind: 'timeout',
      stage,
      idleTimeoutMs: idleError.idleTimeoutMs,
    };
    return { error: new ProviderError(idleError.message, error, facts), facts };
  }
  const facts: ProviderFailureFacts = { kind: 'unknown', stage };
  return { error: toUnknownProviderError(error, facts), facts };
};

const toUnknownProviderError = (
  error: unknown,
  facts: ProviderFailureFacts,
): AgentRuntimeError => {
  if (error instanceof AgentRuntimeError) return error;
  const message =
    error instanceof Error ? error.message : 'Model provider failed';
  return new ProviderError(message, error, facts);
};

const factsFromProviderError = (
  error: ModelProviderError,
): ProviderFailureFacts => ({
  kind: error.kind,
  stage: error.stage,
  ...(error.rejectionReason ? { rejectionReason: error.rejectionReason } : {}),
  ...(error.contextOverflowTokens !== undefined
    ? { contextOverflowTokens: error.contextOverflowTokens }
    : {}),
  ...(error.upstreamStatus !== undefined
    ? { upstreamStatus: error.upstreamStatus }
    : {}),
  ...(error.upstreamRequestId
    ? { upstreamRequestId: error.upstreamRequestId }
    : {}),
  ...(error.retryAfterMs !== undefined
    ? { retryAfterMs: error.retryAfterMs }
    : {}),
  ...(error.timeoutSource ? { timeoutSource: error.timeoutSource } : {}),
  ...(error.transportCode ? { transportCode: error.transportCode } : {}),
  ...(error.host ? { host: error.host } : {}),
});
