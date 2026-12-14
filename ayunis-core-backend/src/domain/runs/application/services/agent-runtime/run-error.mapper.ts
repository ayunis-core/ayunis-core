import type { Logger } from '@nestjs/common';
import type { RunEvent } from '@ayunis/agent-runtime';
import { DEFAULT_MAX_ITERATIONS } from '@ayunis/agent-runtime';
import { ApplicationError } from 'src/common/errors/base.error';
import {
  RunAnonymizationUnavailableError,
  RunContextBudgetExceededError,
  RunExecutionFailedError,
  RunImageLimitExceededError,
  RunMaxIterationsReachedError,
  RunToolRepeatedlyFailingError,
} from 'src/domain/runs/application/runs.errors';
import { mapCreditPolicyError } from 'src/domain/runs/application/util/credit-policy-error.util';
import { mapMalformedToolCallError } from 'src/domain/runs/application/services/agent-runtime/malformed-tool-call-error.mapper';
import {
  mapPortableProviderError,
  mapProviderFailureBehindHook,
} from 'src/domain/runs/application/services/agent-runtime/provider-failure.mapper';
import { mapRuntimeHookError } from 'src/domain/runs/application/services/agent-runtime/runtime-hook-error.mapper';
import {
  reconstructRuntimeAnonymizationError,
  reconstructRuntimeModelError,
} from 'src/domain/runs/application/services/agent-runtime/runtime-model-error.mapper';
import type { RuntimeModelRegistry } from 'src/domain/runs/application/services/agent-runtime/runtime-model.registry';
import { mapUsageAccountingError } from 'src/domain/runs/application/services/agent-runtime/usage-accounting-error.mapper';

type RunErrorEvent = Extract<RunEvent, { type: 'error' }>;

const RUN_ERROR_MAPPERS = new Map<
  string,
  (event: RunErrorEvent) => ApplicationError
>([
  [
    'MAX_ITERATIONS_REACHED',
    (event) => {
      const max = event.details?.maxIterations;
      return new RunMaxIterationsReachedError(
        typeof max === 'number' ? max : DEFAULT_MAX_ITERATIONS,
      );
    },
  ],
  [
    'TOOL_REPEATEDLY_FAILING',
    (event) => {
      const toolName = event.details?.toolName;
      const failureCount = event.details?.failureCount;
      return new RunToolRepeatedlyFailingError(
        typeof toolName === 'string' ? toolName : 'unknown',
        typeof failureCount === 'number' ? failureCount : 0,
      );
    },
  ],
  ['CONTEXT_BUDGET_EXCEEDED', () => new RunContextBudgetExceededError()],
  [
    'IMAGE_LIMIT_EXCEEDED',
    (event) => {
      const max = event.details?.maxImages;
      return new RunImageLimitExceededError(
        typeof max === 'number' ? max : undefined,
      );
    },
  ],
]);

export function mapRunError(
  event: RunErrorEvent,
  logger: Logger,
  models?: RuntimeModelRegistry,
): ApplicationError {
  if (event.code === 'ANONYMIZATION_UNAVAILABLE') {
    return new RunAnonymizationUnavailableError(
      undefined,
      reconstructRuntimeAnonymizationError(event.details),
    );
  }
  const policyError = mapCreditPolicyError(event);
  if (policyError) return policyError;
  const accountingError = mapUsageAccountingError(event, logger);
  if (accountingError) {
    const providerError = mapProviderFailureBehindHook(event, models);
    if (!providerError) return accountingError;
    // The accounting failure is what made the call terminal; the transcript
    // policy reads it from here.
    providerError.cause = accountingError;
    return providerError;
  }
  const hookFailure = mapRuntimeHookError(event, logger);
  if (hookFailure) return hookFailure;
  const runtimeModelError = reconstructRuntimeModelError(event.details);
  if (runtimeModelError instanceof ApplicationError) {
    return runtimeModelError;
  }
  const portableProviderError = mapPortableProviderError(event, models);
  if (portableProviderError) {
    return portableProviderError;
  }
  const malformedToolCall = mapMalformedToolCallError(event, models);
  if (malformedToolCall) return malformedToolCall;
  const mapper = RUN_ERROR_MAPPERS.get(event.code);
  if (mapper) {
    return mapper(event);
  }
  logger.error(
    {
      code: event.code,
      message: event.message,
      details: event.details,
    },
    'Agent runtime failed',
  );
  return new RunExecutionFailedError('Agent runtime failed', {
    runtimeErrorCode: event.code,
  });
}
