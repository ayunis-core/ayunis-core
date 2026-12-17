import { act, renderHook } from '@testing-library/react';
import { createInstance, type i18n as I18n } from 'i18next';
import { describe, expect, it, vi } from 'vitest';
import type { RunErrorResponseDto } from '@ayunis/api-client/schemas';
import common from '@/shared/locales/de/common.json';
import { useRunErrorHandler } from './useRunErrorHandler';

const { showError, translations } = vi.hoisted(() => {
  const translations: { i18n?: I18n } = {};
  return { showError: vi.fn(), translations };
});

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: translations.i18n,
  }),
}));

vi.mock('@/shared/lib/toast', () => ({ showError }));

describe('useRunErrorHandler', () => {
  it('shows the anonymization limit explanation for an oversized message', () => {
    const { result } = renderHook(() => useRunErrorHandler());
    const error: RunErrorResponseDto = {
      type: 'error',
      message: 'Text exceeds maximum anonymization length: 60001 > 60000',
      threadId: 'thread-1',
      timestamp: '2026-08-10T18:00:00.000Z',
      code: 'ANONYMIZATION_INPUT_TOO_LONG',
    };

    act(() => result.current(error));

    expect(showError).toHaveBeenCalledWith(
      'chat.errorAnonymizationInputTooLong',
    );
  });

  it.each([
    'RUN_ANONYMIZATION_UNAVAILABLE',
    'PROVIDER_UNAVAILABLE_CONNECTION_ANONYMIZE',
    'PROVIDER_UNAVAILABLE_TIMEOUT_ANONYMIZE',
    'PROVIDER_UNAVAILABLE_SERVER_ANONYMIZE',
    'PROVIDER_UNAVAILABLE_REJECTED_ANONYMIZE',
  ])('shows the anonymization outage explanation for %s', (code) => {
    const { result } = renderHook(() => useRunErrorHandler());
    const error: RunErrorResponseDto = {
      type: 'error',
      message: 'Anonymization provider unavailable',
      threadId: 'thread-1',
      timestamp: '2026-08-27T12:00:00.000Z',
      code,
    };

    act(() => result.current(error));

    expect(showError).toHaveBeenCalledWith(
      'chat.errorAnonymizationUnavailable',
    );
  });

  it('asks the user to retry while the previous answer is still stopping', () => {
    const { result } = renderHook(() => useRunErrorHandler());
    const error: RunErrorResponseDto = {
      type: 'error',
      message: 'The previous answer in this chat is still being stopped.',
      threadId: 'thread-1',
      timestamp: '2026-10-13T08:32:22.000Z',
      code: 'RUN_THREAD_BUSY',
    };

    act(() => result.current(error));

    expect(showError).toHaveBeenCalledWith('chat.errorThreadBusy');
  });

  it('shows the context-budget explanation for an oversized latest turn', () => {
    const { result } = renderHook(() => useRunErrorHandler());
    const error: RunErrorResponseDto = {
      type: 'error',
      message: 'The latest conversation turn is too large.',
      threadId: 'thread-1',
      timestamp: '2026-07-31T18:00:00.000Z',
      code: 'RUN_CONTEXT_BUDGET_EXCEEDED',
    };

    act(() => result.current(error));

    expect(showError).toHaveBeenCalledWith('chat.errorContextBudgetExceeded');
  });

  it('explains the model image limit instead of a generic failure when a message has too many images', () => {
    const { result } = renderHook(() => useRunErrorHandler());
    const error: RunErrorResponseDto = {
      type: 'error',
      message:
        'The latest message has more images than the model accepts in one request.',
      threadId: 'thread-1',
      timestamp: '2026-12-01T08:00:00.000Z',
      code: 'RUN_IMAGE_LIMIT_EXCEEDED',
      details: { maxImages: 8 },
    };

    act(() => result.current(error));

    expect(showError).toHaveBeenCalledWith('chat.errorImageLimitExceeded');
  });

  it('shows the tool-failure explanation when the repeated-failure breaker aborts the run', () => {
    const { result } = renderHook(() => useRunErrorHandler());
    const error: RunErrorResponseDto = {
      type: 'error',
      message: "Tool 'generate_image' execution failed",
      threadId: 'thread-1',
      timestamp: '2026-08-06T12:00:00.000Z',
      code: 'RUN_TOOL_EXECUTION_FAILED',
    };

    act(() => result.current(error));

    expect(showError).toHaveBeenCalledWith('chat.errorToolExecutionFailed');
  });

  it('explains that the model response was cut off when a tool call hit the output token limit', () => {
    const { result } = renderHook(() => useRunErrorHandler());
    const error: RunErrorResponseDto = {
      type: 'error',
      message:
        "Inference failed: model's tool call was cut off at the output token limit",
      threadId: 'thread-1',
      timestamp: '2026-10-15T09:03:00.000Z',
      code: 'INFERENCE_MALFORMED_TOOL_CALL',
      details: {
        malformedReason: 'token_limit_reached',
        toolNames: ['create_document'],
        provider: 'bedrock',
        modelId: 'claude-opus-5-5',
      },
    };

    act(() => result.current(error));

    expect(showError).toHaveBeenCalledWith(
      'chat.errorMalformedToolCallTokenLimit',
    );
  });

  it('explains that the model used its whole response budget without an answer', () => {
    const { result } = renderHook(() => useRunErrorHandler());
    const error: RunErrorResponseDto = {
      type: 'error',
      message:
        'Inference failed: model exhausted the output token limit without an answer',
      threadId: 'thread-1',
      timestamp: '2026-11-04T09:00:00.000Z',
      code: 'INFERENCE_OUTPUT_LIMIT',
    };

    act(() => result.current(error));

    expect(showError).toHaveBeenCalledWith('chat.errorOutputLimit');
  });

  it.each(['unparseable_arguments', 'tool_disabled_fallback'])(
    'asks for a retry when the model produced an invalid tool call (%s)',
    (malformedReason) => {
      const { result } = renderHook(() => useRunErrorHandler());
      const error: RunErrorResponseDto = {
        type: 'error',
        message:
          'Inference failed: model emitted unparseable tool call arguments',
        threadId: 'thread-1',
        timestamp: '2026-10-15T09:03:00.000Z',
        code: 'INFERENCE_MALFORMED_TOOL_CALL',
        details: { malformedReason, toolNames: ['create_document'] },
      };

      act(() => result.current(error));

      expect(showError).toHaveBeenCalledWith('chat.errorMalformedToolCall');
    },
  );

  it('asks for a retry when a malformed tool call arrives without details', () => {
    const { result } = renderHook(() => useRunErrorHandler());
    const error: RunErrorResponseDto = {
      type: 'error',
      message: 'Internal server error',
      threadId: 'thread-1',
      timestamp: '2026-10-15T09:03:00.000Z',
      code: 'INFERENCE_MALFORMED_TOOL_CALL',
    };

    act(() => result.current(error));

    expect(showError).toHaveBeenCalledWith('chat.errorMalformedToolCall');
  });

  it('shows the timeout explanation when the provider stream stalls', () => {
    const { result } = renderHook(() => useRunErrorHandler());
    const error: RunErrorResponseDto = {
      type: 'error',
      message: 'Model stream produced no data for 180000ms',
      threadId: 'thread-1',
      timestamp: '2026-08-05T11:00:00.000Z',
      code: 'INFERENCE_TIMEOUT',
    };

    act(() => result.current(error));

    expect(showError).toHaveBeenCalledWith('chat.errorInferenceTimeout');
  });

  it('tells a user refused by fair use when premium models are available again', async () => {
    const instance = createInstance();
    await instance.init({ lng: 'de', resources: { de: { common } } });
    translations.i18n = instance;
    const { result } = renderHook(() => useRunErrorHandler());
    const error: RunErrorResponseDto = {
      type: 'error',
      message:
        'Fair use limit reached. Available again at 2026-12-19T13:30:00.000Z.',
      threadId: 'thread-1',
      timestamp: '2026-12-16T09:00:00.000Z',
      code: 'FAIR_USE_LIMIT_REACHED',
      details: { availableAt: '2026-12-19T13:30:00.000Z', window: 'short' },
    };

    act(() => result.current(error));

    expect(showError).toHaveBeenLastCalledWith(
      expect.stringMatching(
        /^Sie haben Premium-Modelle in den letzten Stunden sehr intensiv genutzt\. Ab .+ wieder verfügbar\.$/,
      ),
    );
  });
});
