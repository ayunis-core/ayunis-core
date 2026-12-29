import { rootCertificates } from 'node:tls';

import {
  ENVIRONMENT_RUNNER_PATHS,
  openSessionResponseSchema,
  pollResponseSchema,
  registerResponseSchema,
  RUNNER_ERROR_STATUS,
  runnerErrorResponseSchema,
  type OpenSessionRequest,
  type OpenSessionResponse,
  type PollRequest,
  type PollResponse,
  type PostMessagesRequest,
  type RegisterRequest,
  type RegisterResponse,
  type RunnerErrorCode,
} from '@ayunis/environment-protocol';
import { EnvHttpProxyAgent, fetch, type Response } from 'undici';
import type { z } from 'zod';

import type { ProxyConfig } from '@/config/runner-config';

const REQUEST_TIMEOUT_MS = 30_000;

/**
 * How the runner reacts to a failed request: `fatal` stops it, `session_ended`
 * opens a new session, `transient` (5xx, 404 while the feature is off,
 * network) is retried with backoff.
 */
export type CoreFailureKind = 'fatal' | 'session_ended' | 'transient';

export class CoreRequestError extends Error {
  override readonly name = 'CoreRequestError';

  constructor(
    readonly kind: CoreFailureKind,
    message: string,
    readonly code?: RunnerErrorCode,
  ) {
    super(message);
  }
}

export interface CoreApi {
  register(
    request: RegisterRequest,
    signal: AbortSignal,
  ): Promise<RegisterResponse>;
  openSession(
    credential: string,
    request: OpenSessionRequest,
    signal: AbortSignal,
  ): Promise<OpenSessionResponse>;
  poll(
    credential: string,
    sessionId: string,
    request: PollRequest,
    signal: AbortSignal,
  ): Promise<PollResponse>;
  post(
    credential: string,
    sessionId: string,
    request: PostMessagesRequest,
    signal: AbortSignal,
  ): Promise<void>;
  close(): Promise<void>;
}

export interface CoreApiOptions {
  /** Core's API base URL including `/api`, without a trailing slash. */
  readonly apiUrl: string;
  readonly proxy: ProxyConfig;
  readonly userAgent: string;
}

/** HTTP client for the runner endpoints. Honors HTTP(S)_PROXY and NO_PROXY. */
export function createCoreApi(options: CoreApiOptions): CoreApi {
  return new HttpCoreApi(options);
}

interface SendOptions<T> {
  readonly credential?: string;
  readonly signal?: AbortSignal;
  /** Polls are timed by the transport's signal instead. */
  readonly timeoutMs?: number;
  readonly schema?: z.ZodType<T>;
}

class HttpCoreApi implements CoreApi {
  private readonly dispatcher: EnvHttpProxyAgent;

  constructor(private readonly options: CoreApiOptions) {
    this.dispatcher = createProxyDispatcher(options.proxy);
  }

  async register(
    request: RegisterRequest,
    signal: AbortSignal,
  ): Promise<RegisterResponse> {
    return required(
      await this.send(ENVIRONMENT_RUNNER_PATHS.register, request, {
        signal,
        timeoutMs: REQUEST_TIMEOUT_MS,
        schema: registerResponseSchema,
      }),
    );
  }

  async openSession(
    credential: string,
    request: OpenSessionRequest,
    signal: AbortSignal,
  ): Promise<OpenSessionResponse> {
    return required(
      await this.send(ENVIRONMENT_RUNNER_PATHS.openSession, request, {
        credential,
        signal,
        timeoutMs: REQUEST_TIMEOUT_MS,
        schema: openSessionResponseSchema,
      }),
    );
  }

  async poll(
    credential: string,
    sessionId: string,
    request: PollRequest,
    signal: AbortSignal,
  ): Promise<PollResponse> {
    return required(
      await this.send(ENVIRONMENT_RUNNER_PATHS.poll(sessionId), request, {
        credential,
        signal,
        schema: pollResponseSchema,
      }),
    );
  }

  async post(
    credential: string,
    sessionId: string,
    request: PostMessagesRequest,
    signal: AbortSignal,
  ): Promise<void> {
    await this.send(ENVIRONMENT_RUNNER_PATHS.postMessages(sessionId), request, {
      credential,
      signal,
      timeoutMs: REQUEST_TIMEOUT_MS,
    });
  }

  close(): Promise<void> {
    return this.dispatcher.close();
  }

  private async send<T>(
    path: string,
    body: unknown,
    init: SendOptions<T>,
  ): Promise<T | undefined> {
    let response: Response;
    try {
      response = await fetch(`${this.options.apiUrl}/${path}`, {
        method: 'POST',
        headers: this.headers(init.credential),
        body: JSON.stringify(body),
        signal: requestSignal(init),
        dispatcher: this.dispatcher,
      });
    } catch (error) {
      throw new CoreRequestError('transient', networkMessage(error));
    }
    if (!response.ok) throw await failureOf(response);
    if (init.schema === undefined) {
      await response.body?.cancel();
      return undefined;
    }
    return parseBody(response, init.schema);
  }

  private headers(credential: string | undefined): Record<string, string> {
    return {
      'content-type': 'application/json',
      'user-agent': this.options.userAgent,
      ...(credential === undefined
        ? {}
        : { authorization: `Bearer ${credential}` }),
    };
  }
}

function requestSignal(init: SendOptions<unknown>): AbortSignal | undefined {
  const signals = [
    ...(init.signal ? [init.signal] : []),
    ...(init.timeoutMs === undefined
      ? []
      : [AbortSignal.timeout(init.timeoutMs)]),
  ];
  return signals.length > 0 ? AbortSignal.any(signals) : undefined;
}

/**
 * Honors HTTP(S)_PROXY and NO_PROXY as configured, and trusts the additional
 * certificates from NODE_EXTRA_CA_CERTS.
 */
export function createProxyDispatcher(proxy: ProxyConfig): EnvHttpProxyAgent {
  const tls = trustOptions(proxy.extraCaCertificates);
  return new EnvHttpProxyAgent({
    httpProxy: proxy.httpProxy,
    httpsProxy: proxy.httpsProxy,
    noProxy: proxy.noProxy,
    ...(tls && { connect: tls, requestTls: tls, proxyTls: tls }),
  });
}

/** Trusts Node's bundled roots plus the extra certificates, if any. */
function trustOptions(
  extraCaCertificates: string | undefined,
): { ca: string[] } | undefined {
  if (extraCaCertificates === undefined) return undefined;
  return { ca: [...rootCertificates, extraCaCertificates] };
}

function required<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('Response body expected');
  return value;
}

async function parseBody<T>(
  response: Response,
  schema: z.ZodType<T>,
): Promise<T> {
  let json: unknown;
  try {
    json = await response.json();
  } catch (error) {
    throw new CoreRequestError('transient', networkMessage(error));
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    throw new CoreRequestError(
      'transient',
      `Ayunis answered with an unexpected response body, HTTP ${response.status}`,
    );
  }
  return parsed.data;
}

/**
 * Only a documented error body with the status the contract assigns to its
 * code is taken as Core's verdict; anything else, such as a proxy's or load
 * balancer's error page, is transient.
 */
async function failureOf(response: Response): Promise<CoreRequestError> {
  const json: unknown = await response.json().catch(() => undefined);
  const parsed = runnerErrorResponseSchema.safeParse(json);
  const code = parsed.success ? knownCode(parsed.data.code) : undefined;
  if (parsed.success && code && RUNNER_ERROR_STATUS[code] === response.status) {
    const kind = code === 'session_ended' ? 'session_ended' : 'fatal';
    return new CoreRequestError(kind, parsed.data.message, code);
  }
  return new CoreRequestError(
    'transient',
    `Ayunis answered with HTTP ${response.status}`,
  );
}

function knownCode(code: string): RunnerErrorCode | undefined {
  return Object.hasOwn(RUNNER_ERROR_STATUS, code)
    ? (code as RunnerErrorCode)
    : undefined;
}

function networkMessage(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const cause = error.cause instanceof Error ? `: ${error.cause.message}` : '';
  return `${error.message}${cause}`;
}
