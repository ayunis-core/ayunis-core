import { randomBytes } from 'node:crypto';
import http from 'node:http';
import https from 'node:https';
import type { AddressInfo } from 'node:net';

import {
  type EnvironmentManifest,
  openSessionRequestSchema,
  parseRunnerRequest,
  pollRequestSchema,
  postMessagesRequestSchema,
  registerRequestSchema,
  RUNNER_ERROR_STATUS,
  type RunnerErrorCode,
  SessionEndedError,
} from '@ayunis/environment-protocol';
import { LongPollClientTransport } from '@ayunis/environment-protocol/mcp-client';
import { Client } from '@modelcontextprotocol/client';

export interface FakeSession {
  readonly id: string;
  readonly environmentId: string;
  readonly manifest: EnvironmentManifest;
  readonly runnerVersion: string;
  readonly transport: LongPollClientTransport;
  readonly client: Client;
  /** Resolves once the MCP handshake with the runner completed. */
  readonly ready: Promise<void>;
}

interface Waiter {
  readonly count: number;
  readonly resolve: (session: FakeSession) => void;
}

/**
 * Core's runner endpoints from `@ayunis/environment-protocol`, in memory: one
 * environment, single-use setup tokens, credentials, sessions with an MCP
 * client per session. Tests use it until Core implements the endpoints.
 */
export class FakeCore {
  readonly environmentId = 'env-ratsprotokolle';
  readonly sessions: FakeSession[] = [];
  readonly requests: { path: string; authorization?: string }[] = [];
  registrations = 0;
  /** Answers every request with this status and no documented body. */
  outage: number | undefined;
  /** Rejects register and open session with `unsupported_protocol_version`. */
  protocolRejection: string | undefined;
  /** While set, an accepted registration is answered once it resolves. */
  registrationHold: Promise<void> | undefined;
  private readonly setupTokens = new Set<string>();
  private credential: string | undefined;
  private readonly waiters: Waiter[] = [];

  private readonly server: http.Server;
  private baseUrl = '';

  private constructor(tls: { key: string; cert: string } | undefined) {
    const handler: http.RequestListener = (request, response) => {
      void this.handle(request, response);
    };
    this.server = tls
      ? https.createServer(tls, handler)
      : http.createServer(handler);
  }

  static async start(
    options: {
      tls?: { key: string; cert: string };
      /** Interface to listen on. */
      host?: string;
      /** Host name the runner uses in the API URL. */
      urlHost?: string;
    } = {},
  ): Promise<FakeCore> {
    const core = new FakeCore(options.tls);
    const host = options.host ?? '127.0.0.1';
    await new Promise<void>((resolve) => core.server.listen(0, host, resolve));
    const scheme = options.tls ? 'https' : 'http';
    const urlHost = options.urlHost ?? (options.tls ? 'localhost' : host);
    core.baseUrl = `${scheme}://${urlHost}:${core.port}/api`;
    return core;
  }

  get apiUrl(): string {
    return this.baseUrl;
  }

  get port(): number {
    return (this.server.address() as AddressInfo).port;
  }

  issueSetupToken(): string {
    const token = randomBytes(32).toString('base64url');
    this.setupTokens.add(token);
    return token;
  }

  /** Like "Disconnect environment": revokes the credential, ends the session. */
  async revokeCredential(): Promise<void> {
    this.credential = undefined;
    await this.latestSession()?.transport.close();
  }

  /** Ends the current session as Core does on a restart. */
  async endSession(): Promise<void> {
    await this.latestSession()?.transport.close();
  }

  latestSession(): FakeSession | undefined {
    return this.sessions.at(-1);
  }

  /** Resolves with the `count`-th session once its MCP handshake completed. */
  async waitForSession(count = 1): Promise<FakeSession> {
    const session = await new Promise<FakeSession>((resolve) => {
      if (this.sessions.length >= count) resolve(this.sessions[count - 1]);
      else this.waiters.push({ count, resolve });
    });
    await session.ready;
    return session;
  }

  async close(): Promise<void> {
    for (const session of this.sessions) {
      await session.client.close().catch(() => undefined);
    }
    this.server.closeAllConnections();
    await new Promise<void>((resolve) => this.server.close(() => resolve()));
  }

  private async handle(
    request: http.IncomingMessage,
    response: http.ServerResponse,
  ): Promise<void> {
    const path = (request.url ?? '').replace(/^\/api\//, '');
    this.requests.push({ path, authorization: request.headers.authorization });
    if (this.outage !== undefined) {
      response.writeHead(this.outage).end('<html>Bad gateway</html>');
      return;
    }
    const body = await readJson(request);
    try {
      await this.route(path, body, request, response);
    } catch (error) {
      if (error instanceof SessionEndedError) {
        fail(response, 'session_ended', 'The session ended.');
        return;
      }
      response.writeHead(500).end(String(error));
    }
  }

  private async route(
    path: string,
    body: unknown,
    request: http.IncomingMessage,
    response: http.ServerResponse,
  ): Promise<void> {
    if (this.protocolRejection !== undefined && !path.includes('/poll')) {
      fail(response, 'unsupported_protocol_version', this.protocolRejection);
      return;
    }
    if (path === 'environment-runner/register') {
      this.register(body, response);
      return;
    }
    if (!this.isAuthorized(request)) {
      fail(response, 'invalid_credential', 'The credential was revoked.');
      return;
    }
    if (path === 'environment-runner/sessions') {
      this.openSession(body, response);
      return;
    }
    const match =
      /^environment-runner\/sessions\/([^/]+)\/(poll|messages)$/.exec(path);
    const session = this.sessions.find((s) => s.id === match?.[1]);
    if (match === null || session === undefined) {
      response.writeHead(404).end();
      return;
    }
    if (session !== this.latestSession()) throw new SessionEndedError('old');
    if (match[2] === 'poll') {
      await this.poll(session, body, request, response);
    } else {
      this.receive(session, body, response);
    }
  }

  private register(body: unknown, response: http.ServerResponse): void {
    const parsed = parseRunnerRequest(registerRequestSchema, body);
    if (!parsed.success) {
      json(response, parsed.status, parsed.error);
      return;
    }
    if (!this.setupTokens.delete(parsed.data.setupToken)) {
      fail(response, 'invalid_setup_token', 'The setup token is used.');
      return;
    }
    this.registrations++;
    const credential = randomBytes(32).toString('base64url');
    this.credential = credential;
    void this.latestSession()?.transport.close();
    const answer = () =>
      json(response, 200, { environmentId: this.environmentId, credential });
    if (this.registrationHold === undefined) answer();
    else void this.registrationHold.then(answer);
  }

  private openSession(body: unknown, response: http.ServerResponse): void {
    const parsed = parseRunnerRequest(openSessionRequestSchema, body);
    if (!parsed.success) {
      json(response, parsed.status, parsed.error);
      return;
    }
    void this.latestSession()?.transport.close();
    const transport = new LongPollClientTransport({ maxHoldMs: 200 });
    const client = new Client({ name: 'fake-core', version: '0.0.0' });
    const session: FakeSession = {
      id: randomBytes(8).toString('hex'),
      environmentId: this.environmentId,
      manifest: parsed.data.manifest,
      runnerVersion: parsed.data.runnerVersion,
      transport,
      client,
      ready: client.connect(transport),
    };
    session.ready.catch(() => undefined);
    this.sessions.push(session);
    for (const waiter of [...this.waiters]) {
      if (waiter.count === this.sessions.length) {
        this.waiters.splice(this.waiters.indexOf(waiter), 1);
        waiter.resolve(session);
      }
    }
    json(response, 200, { sessionId: session.id });
  }

  private async poll(
    session: FakeSession,
    body: unknown,
    request: http.IncomingMessage,
    response: http.ServerResponse,
  ): Promise<void> {
    const controller = new AbortController();
    request.once('close', () => controller.abort());
    const result = await session.transport.poll(pollRequestSchema.parse(body), {
      signal: controller.signal,
    });
    json(response, 200, result);
  }

  private receive(
    session: FakeSession,
    body: unknown,
    response: http.ServerResponse,
  ): void {
    session.transport.receive(postMessagesRequestSchema.parse(body));
    response.writeHead(204).end();
  }

  private isAuthorized(request: http.IncomingMessage): boolean {
    return (
      this.credential !== undefined &&
      request.headers.authorization === `Bearer ${this.credential}`
    );
  }
}

function fail(
  response: http.ServerResponse,
  code: RunnerErrorCode,
  message: string,
): void {
  json(response, RUNNER_ERROR_STATUS[code], { code, message });
}

function json(
  response: http.ServerResponse,
  status: number,
  body: unknown,
): void {
  response
    .writeHead(status, { 'content-type': 'application/json' })
    .end(JSON.stringify(body));
}

async function readJson(request: http.IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return undefined;
  }
}
