import type { ProviderRejection } from '@ayunis/inference';

/**
 * OpenAI and Azure mark an oversized request with the
 * `context_length_exceeded` code, which the shared classification reads.
 * StackIT's OpenAI-compatible endpoint sends a plain 400 whose only signal is
 * the wording "Input length (N) exceeds model's …" (AYC-2382).
 */
const INPUT_LENGTH_EXCEEDS_MODEL = /^input length \(\d+\) exceeds model\b/i;

export function classifyOpenAICompatibleRejection(
  error: unknown,
): ProviderRejection | undefined {
  return providerMessages(error).some((message) =>
    INPUT_LENGTH_EXCEEDS_MODEL.test(message),
  )
    ? { reason: 'context_length_exceeded' }
    : undefined;
}

function providerMessages(error: unknown): string[] {
  const record = asRecord(error);
  const body = asRecord(record?.error);
  const nested = asRecord(body?.error);
  return [nested?.message, body?.message, record?.message].filter(
    (message): message is string => typeof message === 'string',
  );
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : undefined;
}
