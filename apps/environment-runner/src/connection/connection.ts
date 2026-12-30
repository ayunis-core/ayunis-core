import {
  ENVIRONMENT_PROTOCOL_VERSION,
  type EnvironmentManifest,
  RECONNECT_BACKOFF,
  type ReconnectBackoff,
  reconnectDelayMs,
} from '@ayunis/environment-protocol';
import {
  LongPollServerTransport,
  SessionEndedError,
} from '@ayunis/environment-protocol/mcp-server';
import type { Protocol, ServerContext } from '@modelcontextprotocol/server';

import { FatalError } from '@/fatal-error';
import { describeError, type Logger } from '@/log';
import { type CoreApi, CoreRequestError } from './core-api';
import {
  type CredentialStore,
  hashSetupToken,
  type StoredCredential,
} from './credential-store';

/**
 * How long an exchange of the setup token may still take once the runner is
 * told to stop. Ayunis uses the token up when it accepts it, so the answer
 * must be stored; Docker kills a container 10 s after stopping it.
 */
const REGISTER_SHUTDOWN_GRACE_MS = 5000;

export interface ConnectionOptions {
  readonly api: CoreApi;
  readonly store: CredentialStore;
  readonly setupToken: string | undefined;
  readonly manifest: EnvironmentManifest;
  readonly runnerVersion: string;
  /** A fresh MCP server for each session. */
  readonly createServer: () => Protocol<ServerContext>;
  readonly logger: Logger;
  /** Aborting it disconnects and makes {@link runConnection} resolve. */
  readonly signal: AbortSignal;
  readonly backoff?: ReconnectBackoff;
}

/**
 * Registers if needed, then keeps a session with Core open, opening a new
 * one whenever Core ends it, until `signal` aborts. Throws a
 * {@link FatalError} when Core refuses the runner for good.
 */
export async function runConnection(options: ConnectionOptions): Promise<void> {
  const credential = await obtainCredential(options);
  if (credential === undefined) return;
  while (!options.signal.aborted) {
    const session = await retrying(options, 'open a session', () =>
      options.api.openSession(
        credential.credential,
        {
          protocolVersion: ENVIRONMENT_PROTOCOL_VERSION,
          runnerVersion: options.runnerVersion,
          manifest: options.manifest,
        },
        options.signal,
      ),
    );
    if (session === undefined) return;
    options.logger.info(
      `Connected to Ayunis as environment ${credential.environmentId}.`,
    );
    await serveSession(options, credential.credential, session.sessionId);
    if (!isAborted(options.signal)) {
      options.logger.info('Ayunis ended the session; opening a new one.');
    }
  }
}

async function obtainCredential(
  options: ConnectionOptions,
): Promise<StoredCredential | undefined> {
  const stored = await options.store.load();
  const { setupToken } = options;
  if (setupToken === undefined) {
    if (stored !== undefined) return stored;
    throw new FatalError(
      'No credential is stored and AYUNIS_SETUP_TOKEN is not set. Generate a setup token for the environment in the Ayunis admin settings and start the runner with it.',
    );
  }
  const setupTokenHash = hashSetupToken(setupToken);
  if (stored?.setupTokenHash === setupTokenHash) {
    options.logger.info(
      'Using the stored credential; the setup token in AYUNIS_SETUP_TOKEN was already exchanged for it.',
    );
    return stored;
  }
  const registered = await retrying(options, 'register', () =>
    withShutdownGrace(options.signal, REGISTER_SHUTDOWN_GRACE_MS, (signal) =>
      options.api.register(
        {
          protocolVersion: ENVIRONMENT_PROTOCOL_VERSION,
          runnerVersion: options.runnerVersion,
          setupToken,
        },
        signal,
      ),
    ),
  );
  if (registered === undefined) return undefined;
  const credential = { ...registered, setupTokenHash };
  await options.store.save(credential);
  options.logger.info(
    `Registered with Ayunis as environment ${registered.environmentId}; the credential is stored in ${options.store.path}.`,
  );
  return credential;
}

/**
 * Runs `request` with a signal that aborts `graceMs` after `shutdown` does,
 * so a request already sent can still be answered.
 */
async function withShutdownGrace<T>(
  shutdown: AbortSignal,
  graceMs: number,
  request: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  let timer: NodeJS.Timeout | undefined;
  const onShutdown = () => {
    timer = setTimeout(() => controller.abort(shutdown.reason), graceMs);
  };
  if (shutdown.aborted) onShutdown();
  else shutdown.addEventListener('abort', onShutdown, { once: true });
  try {
    return await request(controller.signal);
  } finally {
    shutdown.removeEventListener('abort', onShutdown);
    clearTimeout(timer);
  }
}

/**
 * Runs `request` until it succeeds, retrying transient failures with
 * backoff. Resolves undefined when `signal` aborts first.
 */
async function retrying<T>(
  options: ConnectionOptions,
  action: string,
  request: () => Promise<T>,
): Promise<T | undefined> {
  let attempt = 0;
  while (!options.signal.aborted) {
    try {
      return await request();
    } catch (error) {
      if (isAborted(options.signal)) return undefined;
      if (error instanceof CoreRequestError && error.kind === 'fatal') {
        throw fatalErrorFor(error);
      }
      const delay = reconnectDelayMs(
        attempt++,
        options.backoff ?? RECONNECT_BACKOFF,
      );
      options.logger.warn(
        `Can't ${action} with Ayunis (${describeError(error)}); retrying in ${Math.round(delay / 1000)} s.`,
      );
      await sleep(delay, options.signal);
    }
  }
  return undefined;
}

async function serveSession(
  options: ConnectionOptions,
  credential: string,
  sessionId: string,
): Promise<void> {
  let fatal: CoreRequestError | undefined;
  const endOnRefusal = async <T>(request: () => Promise<T>): Promise<T> => {
    try {
      return await request();
    } catch (error) {
      if (error instanceof CoreRequestError && error.kind !== 'transient') {
        if (error.kind === 'fatal') fatal = error;
        throw new SessionEndedError(error.message);
      }
      throw error;
    }
  };
  const transport = new LongPollServerTransport({
    poll: (request, signal) =>
      endOnRefusal(() =>
        options.api.poll(credential, sessionId, request, signal),
      ),
    post: (request, signal) =>
      endOnRefusal(() =>
        options.api.post(credential, sessionId, request, signal),
      ),
    backoff: options.backoff,
  });
  await runServerUntilClosed(options, transport);
  if (fatal !== undefined && !options.signal.aborted) {
    throw fatalErrorFor(fatal);
  }
}

async function runServerUntilClosed(
  options: ConnectionOptions,
  transport: LongPollServerTransport,
): Promise<void> {
  const server = options.createServer();
  const closed = new Promise<void>((resolve) => {
    server.onclose = resolve;
  });
  server.onerror = (error) => {
    if (error instanceof SessionEndedError) return;
    options.logger.warn(
      `Connection to Ayunis interrupted (${describeError(error)}); retrying.`,
    );
  };
  const disconnect = () => void server.close();
  options.signal.addEventListener('abort', disconnect, { once: true });
  try {
    await server.connect(transport);
    if (options.signal.aborted) await server.close();
    await closed;
  } finally {
    options.signal.removeEventListener('abort', disconnect);
  }
}

function fatalErrorFor(error: CoreRequestError): FatalError {
  const reason = asSentence(error.message);
  if (error.code === 'invalid_setup_token') {
    return new FatalError(
      `Ayunis rejected the setup token: ${reason} A setup token works once and expires after 24 hours. Generate a new one in the Ayunis admin settings and restart the runner with AYUNIS_SETUP_TOKEN set to it.`,
    );
  }
  if (error.code === 'invalid_credential') {
    return new FatalError(
      `Ayunis rejected the runner's credential: ${reason} The environment was disconnected, connected with a newer setup token, or deleted. To connect this runner again, generate a new setup token in the Ayunis admin settings and restart the runner with AYUNIS_SETUP_TOKEN set to it.`,
    );
  }
  if (error.code === 'unsupported_protocol_version') {
    return new FatalError(error.message);
  }
  return new FatalError(
    `Ayunis rejected the runner's request: ${reason} Update the environment runner.`,
  );
}

function asSentence(message: string): string {
  const trimmed = message.trim();
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

/** Reads the flag through a call, which TypeScript does not narrow. */
function isAborted(signal: AbortSignal): boolean {
  return signal.aborted;
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const done = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal.addEventListener('abort', done, { once: true });
  });
}
