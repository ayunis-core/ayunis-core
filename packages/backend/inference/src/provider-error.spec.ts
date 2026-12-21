import { describe, expect, it, vi } from 'vitest';

import {
  ModelProviderError,
  normalizeProviderError,
  normalizeProviderStreamErrors,
  type ProviderFailureKind,
} from './index';

const ESTABLISHMENT = { stage: 'stream_establishment' } as const;

describe('normalizeProviderError', () => {
  it.each([
    [{ status: 503 }, 503, 'server'],
    [{ statusCode: 429 }, 429, 'rate_limit'],
    [{ status_code: 422 }, 422, 'rejection'],
    [{ response: { status: 408 } }, 408, 'timeout'],
    [{ $metadata: { httpStatusCode: 504 } }, 504, 'timeout'],
  ] as const)(
    'extracts upstream status from %#',
    (sdkError, upstreamStatus, kind) => {
      const error = normalizeProviderError(sdkError, ESTABLISHMENT);

      expect(error).toMatchObject({ kind, upstreamStatus });
    },
  );

  it.each([
    ['code', { code: 'rate_limit_exceeded' }],
    ['type', { type: 'too_many_requests' }],
    ['nested code', { error: { code: 'no_capacity' } }],
  ] as const)(
    'classifies a statusless provider rate limit from its %s',
    (_label, sdkError) => {
      expect(normalizeProviderError(sdkError, ESTABLISHMENT)).toMatchObject({
        kind: 'rate_limit',
        upstreamStatus: undefined,
      });
    },
  );

  it.each([
    ['Azure type', { type: 'service_unavailable_error' }],
    ['Azure code', { error: { code: 'server_error', type: 'server_error' } }],
    ['Bedrock type', { error: { type: 'overloaded_error' } }],
    ['Bedrock stream error type', { error: { type: 'api_error' } }],
  ] as const)(
    'classifies a statusless provider server fault from its %s',
    (_label, sdkError) => {
      expect(normalizeProviderError(sdkError, ESTABLISHMENT)).toMatchObject({
        kind: 'server',
        upstreamStatus: undefined,
      });
    },
  );

  it.each([
    ['rejection', { status: 400, type: 'server_error' }],
    ['abort', { name: 'AbortError', type: 'overloaded_error' }],
    ['rate_limit', { code: 'rate_limit_exceeded', type: 'server_error' }],
  ] satisfies ReadonlyArray<readonly [ProviderFailureKind, object]>)(
    'preserves an existing %s classification over server-fault diagnostics',
    (kind, sdkError) => {
      expect(normalizeProviderError(sdkError, ESTABLISHMENT).kind).toBe(kind);
    },
  );

  it.each([
    ['code', { status: 400, code: 'context_length_exceeded' }],
    [
      'nested code',
      { status: 400, error: { code: 'context_length_exceeded' } },
    ],
    [
      'doubly nested code',
      { status: 400, error: { error: { code: 'context_length_exceeded' } } },
    ],
  ] as const)(
    'marks an OpenAI-compatible context-length rejection from its %s',
    (_label, sdkError) => {
      expect(normalizeProviderError(sdkError, ESTABLISHMENT)).toMatchObject({
        kind: 'rejection',
        rejectionReason: 'context_length_exceeded',
      });
    },
  );

  it.each([
    ['content_filter', { status: 400, error: { code: 'content_filter' } }],
    [
      'unsupported_parameter',
      { status: 400, error: { code: 'unsupported_parameter' } },
    ],
    [
      'invalid_tool_schema',
      { status: 400, error: { code: 'invalid_function_parameters' } },
    ],
    ['authentication_failed', { status: 401 }],
    ['authentication_failed', { status: 403, type: 'permission_error' }],
    [
      'authentication_failed',
      { status: 403, error: { code: 'invalid_api_key' } },
    ],
  ] as const)(
    'classifies a %s rejection from structured provider facts',
    (rejectionReason, sdkError) => {
      expect(normalizeProviderError(sdkError, ESTABLISHMENT)).toMatchObject({
        kind: 'rejection',
        rejectionReason,
      });
    },
  );

  it('leaves a bare 403 without a reason', () => {
    const error = normalizeProviderError(
      { status: 403, message: 'Access denied for this region' },
      ESTABLISHMENT,
    );

    expect(error.kind).toBe('rejection');
    expect(error.rejectionReason).toBeUndefined();
  });

  it('does not guess a reason from free-text wording', () => {
    const error = normalizeProviderError(
      {
        status: 400,
        message: "This model's maximum context length is 32768 tokens",
      },
      ESTABLISHMENT,
    );

    expect(error.rejectionReason).toBeUndefined();
  });

  it('takes the rejection reason from the provider classifier', () => {
    const sdkError = { status: 400, message: 'provider-specific wording' };

    const error = normalizeProviderError(sdkError, {
      ...ESTABLISHMENT,
      classifyRejection: (cause) =>
        cause === sdkError
          ? { reason: 'context_length_exceeded', contextOverflowTokens: 10_950 }
          : undefined,
    });

    expect(error).toMatchObject({
      kind: 'rejection',
      rejectionReason: 'context_length_exceeded',
      contextOverflowTokens: 10_950,
    });
  });

  it('leaves an ordinary rejection without a reason', () => {
    const error = normalizeProviderError(
      { status: 400, error: { code: 'invalid_request_error' } },
      { ...ESTABLISHMENT, classifyRejection: () => undefined },
    );

    expect(error.kind).toBe('rejection');
    expect(error.rejectionReason).toBeUndefined();
  });

  it('only classifies rejection reasons for rejections', () => {
    const classifyRejection = vi.fn(() => ({
      reason: 'context_length_exceeded' as const,
    }));

    const error = normalizeProviderError(
      { status: 503, code: 'context_length_exceeded' },
      { ...ESTABLISHMENT, classifyRejection },
    );

    expect(error.kind).toBe('server');
    expect(error.rejectionReason).toBeUndefined();
    expect(classifyRejection).not.toHaveBeenCalled();
  });

  it('leaves an unknown statusless provider diagnostic unclassified', () => {
    const error = normalizeProviderError(
      { code: 'deployment_condition', type: 'upstream_error' },
      ESTABLISHMENT,
    );

    expect(error.kind).toBe('unknown');
  });

  it.each([
    ['rejection', { status: 400, code: 'rate_limit_exceeded' }],
    ['abort', { name: 'AbortError', type: 'too_many_requests' }],
  ] satisfies ReadonlyArray<readonly [ProviderFailureKind, object]>)(
    'preserves an existing %s classification over rate-limit diagnostics',
    (kind, sdkError) => {
      expect(normalizeProviderError(sdkError, ESTABLISHMENT).kind).toBe(kind);
    },
  );

  it.each([
    [400, 'rejection'],
    [401, 'rejection'],
    [408, 'timeout'],
    [429, 'rate_limit'],
    [499, 'rejection'],
    [500, 'server'],
    [504, 'timeout'],
    [599, 'server'],
    [399, 'unknown'],
    [600, 'unknown'],
  ] satisfies ReadonlyArray<readonly [number, ProviderFailureKind]>)(
    'classifies status %i as %s',
    (status, kind) => {
      expect(normalizeProviderError({ status }, ESTABLISHMENT).kind).toBe(kind);
    },
  );

  it.each([
    [{ request_id: 'req_snake' }, 'req_snake'],
    [{ requestId: 'req_camel' }, 'req_camel'],
    [{ requestID: 'req_caps' }, 'req_caps'],
    [{ _request_id: 'req_anthropic' }, 'req_anthropic'],
    [{ $metadata: { requestId: 'req_aws' } }, 'req_aws'],
    [{ headers: { 'X-Request-ID': 'req_header' } }, 'req_header'],
    [
      {
        response: { headers: new Headers({ 'apim-request-id': 'req_azure' }) },
      },
      'req_azure',
    ],
  ] as const)('extracts request IDs from %#', (sdkError, upstreamRequestId) => {
    expect(
      normalizeProviderError(sdkError, ESTABLISHMENT).upstreamRequestId,
    ).toBe(upstreamRequestId);
  });

  it('rejects unsafe request IDs', () => {
    const error = normalizeProviderError(
      { request_id: 'request id containing spaces' },
      ESTABLISHMENT,
    );

    expect(error.upstreamRequestId).toBeUndefined();
  });

  it.each([
    [{ headers: { 'retry-after': 2.5 } }, 2_500],
    [{ headers: { 'Retry-After': '3' } }, 3_000],
    [
      { response: { headers: new Headers({ 'retry-after-ms': '1250' }) } },
      1_250,
    ],
    [{ headers: { 'retry-after': '2s' } }, 2_000],
    [{ headers: { 'retry-after': '1m20s' } }, 80_000],
    [{ headers: { 'retry-after': '1.5s' } }, 1_500],
    [{ headers: { 'retry-after': '250ms' } }, 250],
  ] as const)('extracts retry timing from %#', (sdkError, retryAfterMs) => {
    expect(normalizeProviderError(sdkError, ESTABLISHMENT).retryAfterMs).toBe(
      retryAfterMs,
    );
  });

  it('prefers retry-after-ms over retry-after seconds', () => {
    const error = normalizeProviderError(
      { headers: { 'retry-after': '10', 'retry-after-ms': '750' } },
      ESTABLISHMENT,
    );

    expect(error.retryAfterMs).toBe(750);
  });

  it.each([
    'soon',
    '2x',
    'Wed, 21 Oct 2026 07:28:00 GMT',
    '-1s',
    '1.2.3s',
    '.s',
  ])('ignores unparseable retry-after %s', (value) => {
    const error = normalizeProviderError(
      { headers: { 'retry-after': value } },
      ESTABLISHMENT,
    );

    expect(error.retryAfterMs).toBeUndefined();
  });

  it.each([
    'ECONNRESET',
    'ECONNREFUSED',
    'ENOTFOUND',
    'EAI_AGAIN',
    'EPIPE',
    'UND_ERR_SOCKET',
  ])('classifies transport code %s as a connection failure', (code) => {
    const error = normalizeProviderError(
      new Error('fetch failed', { cause: { code } }),
      ESTABLISHMENT,
    );

    expect(error.kind).toBe('connection');
  });

  it.each([
    'ETIMEDOUT',
    'ERR_SOCKET_TIMEOUT',
    'UND_ERR_CONNECT_TIMEOUT',
    'UND_ERR_HEADERS_TIMEOUT',
    'UND_ERR_BODY_TIMEOUT',
  ])('classifies transport code %s as a timeout', (code) => {
    const error = normalizeProviderError(
      { code },
      { ...ESTABLISHMENT, timeoutSource: 'response_start' },
    );

    expect(error).toMatchObject({
      kind: 'timeout',
      timeoutSource: 'transport',
    });
  });

  it.each([408, 504])(
    'does not assign an adapter timeout source to upstream status %i',
    (status) => {
      const error = normalizeProviderError(
        { status },
        { ...ESTABLISHMENT, timeoutSource: 'response_start' },
      );

      expect(error).toMatchObject({ kind: 'timeout' });
      expect(error.timeoutSource).toBeUndefined();
    },
  );

  it('uses an adapter timeout hint for an SDK timeout wrapper', () => {
    const error = normalizeProviderError(
      { name: 'APIConnectionTimeoutError' },
      { ...ESTABLISHMENT, timeoutSource: 'response_start' },
    );

    expect(error).toMatchObject({
      kind: 'timeout',
      timeoutSource: 'response_start',
    });
  });

  it.each([
    ['ECONNRESET', 'connection'],
    ['ETIMEDOUT', 'timeout'],
  ] satisfies ReadonlyArray<readonly [string, ProviderFailureKind]>)(
    'prefers transport code %s over a synthesized HTTP status',
    (code, kind) => {
      const error = normalizeProviderError(
        { code, status: 500 },
        ESTABLISHMENT,
      );

      expect(error.kind).toBe(kind);
    },
  );

  it.each([
    ['APIConnectionError', 'connection'],
    ['ConnectionError', 'connection'],
    ['FetchError', 'connection'],
    ['APIConnectionTimeoutError', 'timeout'],
    ['RequestTimeoutError', 'timeout'],
    ['TimeoutError', 'timeout'],
  ] satisfies ReadonlyArray<readonly [string, ProviderFailureKind]>)(
    'classifies SDK error class %s as %s',
    (name, kind) => {
      const error = normalizeProviderError({ name }, ESTABLISHMENT);

      expect(error.kind).toBe(kind);
    },
  );

  it('uses an SDK error constructor name when its Error name is generic', () => {
    class APIConnectionError extends Error {}

    expect(
      normalizeProviderError(new APIConnectionError(), ESTABLISHMENT).kind,
    ).toBe('connection');
  });

  it('classifies an SDK AbortError as an abort', () => {
    expect(
      normalizeProviderError(
        new DOMException('operation aborted', 'AbortError'),
        ESTABLISHMENT,
      ).kind,
    ).toBe('abort');
  });

  it('classifies an APIUserAbortError without a cause as an abort', () => {
    const error = normalizeProviderError(
      { name: 'APIUserAbortError' },
      ESTABLISHMENT,
    );

    expect(error.kind).toBe('abort');
  });

  it('recognizes an APIUserAbortError from an aborted host signal', () => {
    const controller = new AbortController();
    controller.abort();

    const error = normalizeProviderError(
      { name: 'APIUserAbortError' },
      { ...ESTABLISHMENT, signal: controller.signal },
    );

    expect(error.kind).toBe('abort');
  });

  it('classifies the host abort reason as an abort', () => {
    const controller = new AbortController();
    const reason = Object.assign(new Error('cancelled'), {
      code: 'ECONNRESET',
      status: 500,
    });
    controller.abort(reason);

    const error = normalizeProviderError(reason, {
      ...ESTABLISHMENT,
      signal: controller.signal,
    });

    expect(error.kind).toBe('abort');
  });

  it('classifies an abort-shaped failure from an aborted host signal as an abort', () => {
    const controller = new AbortController();
    controller.abort();

    const error = normalizeProviderError(
      { name: 'AbortError', code: 'ECONNRESET' },
      { ...ESTABLISHMENT, signal: controller.signal },
    );

    expect(error.kind).toBe('abort');
  });

  it.each([
    [{ code: 'ECONNRESET' }, 'connection'],
    [{ status: 500 }, 'server'],
  ] satisfies ReadonlyArray<readonly [object, ProviderFailureKind]>)(
    'preserves %s when the host signal was aborted concurrently',
    (sdkError, kind) => {
      const controller = new AbortController();
      controller.abort();

      expect(
        normalizeProviderError(sdkError, {
          ...ESTABLISHMENT,
          signal: controller.signal,
        }).kind,
      ).toBe(kind);
    },
  );

  it('classifies an abort-shaped failure as the fired adapter timeout', () => {
    const controller = new AbortController();
    const timeoutController = new AbortController();
    controller.abort();
    timeoutController.abort();

    const error = normalizeProviderError(
      new DOMException('deadline exceeded', 'AbortError'),
      {
        stage: 'stream_consumption',
        signal: controller.signal,
        timeoutSignal: timeoutController.signal,
        timeoutSource: 'whole_stream',
      },
    );

    expect(error).toMatchObject({
      kind: 'timeout',
      stage: 'stream_consumption',
      timeoutSource: 'whole_stream',
    });
  });

  it('does not apply a timeout signal source before that signal fires', () => {
    const timeoutController = new AbortController();

    const error = normalizeProviderError(
      new DOMException('operation aborted', 'AbortError'),
      {
        ...ESTABLISHMENT,
        timeoutSignal: timeoutController.signal,
        timeoutSource: 'response_start',
      },
    );

    expect(error.kind).toBe('abort');
    expect(error.timeoutSource).toBeUndefined();
  });

  it('preserves a provider failure when the timeout signal fires concurrently', () => {
    const timeoutController = new AbortController();
    timeoutController.abort();

    const error = normalizeProviderError(
      { status: 500 },
      {
        ...ESTABLISHMENT,
        timeoutSignal: timeoutController.signal,
        timeoutSource: 'response_start',
      },
    );

    expect(error).toMatchObject({ kind: 'server', upstreamStatus: 500 });
    expect(error.timeoutSource).toBeUndefined();
  });

  it('preserves safe transport facts from the cause chain', () => {
    const cause = new Error('fetch failed', {
      cause: {
        code: 'ECONNRESET',
        hostname: 'api.provider.example',
      },
    });

    const error = normalizeProviderError(cause, ESTABLISHMENT);

    expect(error).toMatchObject({
      kind: 'connection',
      transportCode: 'ECONNRESET',
      host: 'api.provider.example',
    });
  });

  it('omits unsafe transport facts', () => {
    const error = normalizeProviderError(
      {
        name: 'ConnectionError',
        code: 'unsafe code\nvalue',
        hostname: 'https://user:secret@provider.example',
      },
      ESTABLISHMENT,
    );

    expect(error.kind).toBe('connection');
    expect(error.transportCode).toBeUndefined();
    expect(error.host).toBeUndefined();
  });

  it('preserves provider facts and the original cause without exposing its message', () => {
    const cause = Object.assign(new Error('secret provider payload'), {
      status: 429,
      request_id: 'req_123',
      headers: { 'retry-after': '4' },
    });

    const error = normalizeProviderError(cause, ESTABLISHMENT);

    expect(error).toBeInstanceOf(ModelProviderError);
    expect(error).toMatchObject({
      name: 'ModelProviderError',
      kind: 'rate_limit',
      stage: 'stream_establishment',
      upstreamStatus: 429,
      upstreamRequestId: 'req_123',
      retryAfterMs: 4_000,
      cause,
    });
    expect(error.message).not.toContain(cause.message);
  });

  it('preserves non-Error throw values as the cause of an unknown failure', () => {
    const cause = { providerPayload: true };

    const error = normalizeProviderError(cause, {
      stage: 'stream_consumption',
    });

    expect(error).toMatchObject({
      kind: 'unknown',
      stage: 'stream_consumption',
      cause,
    });
  });

  it('does not wrap an already normalized provider error again', () => {
    const original = normalizeProviderError({ status: 503 }, ESTABLISHMENT);

    expect(
      normalizeProviderError(original, { stage: 'stream_consumption' }),
    ).toBe(original);
  });
});

// Shape undici 8.12.4 produces when a `Connection: close` response ends inside
// a chunk; the backend's truncated-provider-response spec pins it against the
// real client. Its parser error carries no `code`.
const EOF_REASON =
  'Response does not match the HTTP/1.1 protocol (Invalid EOF state)';

function parserError(message: string, code?: string): Error {
  return Object.assign(new Error(message), {
    name: 'HTTPParserError',
    code,
    data: 'raw response bytes',
  });
}

describe('normalizeProviderError for a truncated response body', () => {
  const CONSUMPTION = { stage: 'stream_consumption' } as const;

  it('classifies a body the upstream cut mid-chunk as a connection failure', () => {
    const error = new TypeError('terminated', {
      cause: parserError(EOF_REASON),
    });

    const normalized = normalizeProviderError(error, CONSUMPTION);

    expect(normalized).toMatchObject({
      kind: 'connection',
      stage: 'stream_consumption',
      transportCode: 'HPE_INVALID_EOF_STATE',
      message: 'Model provider request failed',
    });
    expect(normalized.timeoutSource).toBeUndefined();
  });

  it('classifies the parser error by its code once undici sets one', () => {
    const error = new TypeError('terminated', {
      cause: parserError('parser failed', 'HPE_INVALID_EOF_STATE'),
    });

    expect(normalizeProviderError(error, CONSUMPTION)).toMatchObject({
      kind: 'connection',
      transportCode: 'HPE_INVALID_EOF_STATE',
    });
  });

  it.each([
    ['no cause', new TypeError('terminated')],
    [
      'a decompression failure',
      new TypeError('terminated', {
        cause: Object.assign(new Error('incorrect header check'), {
          code: 'Z_DATA_ERROR',
        }),
      }),
    ],
    [
      'another parser failure',
      new TypeError('terminated', {
        cause: parserError(
          'Response does not match the HTTP/1.1 protocol (Invalid character in chunk size)',
        ),
      }),
    ],
    ['the EOF wording outside a parser error', new Error(EOF_REASON)],
  ])('leaves a terminated body with %s unclassified', (_label, error) => {
    expect(normalizeProviderError(error, CONSUMPTION).kind).toBe('unknown');
  });
});

describe('normalizeProviderStreamErrors', () => {
  it('normalizes iterator.next failures and preserves them over cleanup failures', async () => {
    const primary = Object.assign(new Error('socket closed'), {
      code: 'ECONNRESET',
    });
    const cleanup = new Error('cleanup failed');
    let cleanupCalls = 0;
    const iterable = iterableFromIterator<number>({
      next: async () => Promise.reject(primary),
      return: async () => {
        cleanupCalls += 1;
        throw cleanup;
      },
    });

    const iterator = normalizeProviderStreamErrors(iterable, {
      stage: 'stream_consumption',
    })[Symbol.asyncIterator]();

    await expect(iterator.next()).rejects.toMatchObject({
      kind: 'connection',
      cause: primary,
    });
    expect(cleanupCalls).toBe(1);
  });

  it('leaves caller conversion failures unnormalized and closes the iterator', async () => {
    const conversionError = new Error('local conversion failed');
    let cleanupCalls = 0;
    const iterable = iterableFromIterator<number>({
      next: async () => ({ done: false, value: 1 }),
      return: async () => {
        cleanupCalls += 1;
        return { done: true, value: undefined };
      },
    });

    const consume = async (): Promise<void> => {
      for await (const value of normalizeProviderStreamErrors(
        iterable,
        ESTABLISHMENT,
      )) {
        expect(value).toBe(1);
        throw conversionError;
      }
    };

    await expect(consume()).rejects.toBe(conversionError);
    expect(cleanupCalls).toBe(1);
  });

  it('suppresses cleanup rejection when a consumer abandons the stream', async () => {
    const cleanup = new Error('cleanup failed');
    let cleanupCalls = 0;
    const iterable = iterableFromIterator<number>({
      next: async () => ({ done: false, value: 1 }),
      return: async () => {
        cleanupCalls += 1;
        throw cleanup;
      },
    });

    const consumeOne = async (): Promise<number> => {
      for await (const value of normalizeProviderStreamErrors(
        iterable,
        ESTABLISHMENT,
      )) {
        return value;
      }
      return 0;
    };

    await expect(consumeOne()).resolves.toBe(1);
    expect(cleanupCalls).toBe(1);
  });

  it('does not normalize iterable construction failures', async () => {
    const constructionError = new Error('iterator construction failed');
    const iterable: AsyncIterable<number> = {
      [Symbol.asyncIterator]() {
        throw constructionError;
      },
    };

    const iterator = normalizeProviderStreamErrors(iterable, ESTABLISHMENT)[
      Symbol.asyncIterator
    ]();

    await expect(iterator.next()).rejects.toBe(constructionError);
  });

  it('turns completion after host cancellation into an abort', async () => {
    const controller = new AbortController();
    const reason = new Error('host cancelled');
    let cleanupCalls = 0;
    controller.abort(reason);
    const iterable = iterableFromIterator<number>({
      next: async () => ({ done: true, value: undefined }),
      return: async () => {
        cleanupCalls += 1;
        return { done: true, value: undefined };
      },
    });

    const iterator = normalizeProviderStreamErrors(iterable, {
      stage: 'stream_consumption',
      signal: controller.signal,
    })[Symbol.asyncIterator]();

    await expect(iterator.next()).rejects.toMatchObject({
      kind: 'abort',
      stage: 'stream_consumption',
      cause: reason,
    });
    expect(cleanupCalls).toBe(1);
  });

  it('turns completion after an adapter timeout into a sourced timeout', async () => {
    const timeoutController = new AbortController();
    const reason = new Error('response start deadline');
    timeoutController.abort(reason);
    const iterable = iterableFromIterator<number>({
      next: async () => ({ done: true, value: undefined }),
    });

    const iterator = normalizeProviderStreamErrors(iterable, {
      stage: 'stream_consumption',
      timeoutSignal: timeoutController.signal,
      timeoutSource: 'response_start',
    })[Symbol.asyncIterator]();

    await expect(iterator.next()).rejects.toMatchObject({
      kind: 'timeout',
      stage: 'stream_consumption',
      timeoutSource: 'response_start',
      cause: reason,
    });
  });

  it('does not close an iterator that completed while signals remain live', async () => {
    const controller = new AbortController();
    const timeoutController = new AbortController();
    let cleanupCalls = 0;
    const iterable = iterableFromIterator<number>({
      next: async () => ({ done: true, value: undefined }),
      return: async () => {
        cleanupCalls += 1;
        return { done: true, value: undefined };
      },
    });

    const values: number[] = [];
    for await (const value of normalizeProviderStreamErrors(iterable, {
      ...ESTABLISHMENT,
      signal: controller.signal,
      timeoutSignal: timeoutController.signal,
      timeoutSource: 'whole_stream',
    })) {
      values.push(value);
    }

    expect(values).toEqual([]);
    expect(cleanupCalls).toBe(0);
  });
});

function iterableFromIterator<T>(iterator: AsyncIterator<T>): AsyncIterable<T> {
  return { [Symbol.asyncIterator]: () => iterator };
}
