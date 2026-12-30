import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { Client, type Tool as McpTool } from '@modelcontextprotocol/client';
import {
  isRunnerOnline,
  ONLINE_WINDOW_MS,
  type PollRequest,
  type PollResponse,
  type PostMessagesRequest,
} from '@ayunis/environment-protocol';
import {
  LongPollClientTransport,
  SessionEndedError,
} from '@ayunis/environment-protocol/mcp-client';
import { randomUUID, type UUID } from 'crypto';
import { RunnerSessionEndedError } from 'src/domain/environments/application/environment-runner.errors';
import type { EnvironmentTool } from 'src/domain/environments/application/models/environment-tool.model';

const SWEEP_INTERVAL_MS = 15_000;
/**
 * A run waits this long for the tool list, including a handshake still in
 * progress, before it goes on without them.
 */
const LIST_TOOLS_TIMEOUT_MS = 10_000;

export interface RunnerSession {
  environmentId: UUID;
  credentialHash: string;
  sessionId: string;
}

interface EnvironmentLink {
  readonly environmentId: UUID;
  readonly sessionId: string;
  /** Only the credential that opened the session can use it. */
  readonly credentialHash: string;
  readonly openedAt: number;
  readonly transport: LongPollClientTransport;
  readonly client: Client;
  initialized: boolean;
  /** Settles when the MCP handshake completed or failed; never rejects. */
  handshake: Promise<void>;
  /** The runner reads its tools once at start, so one listing per session. */
  tools?: Promise<EnvironmentTool[]>;
}

/**
 * The runner sessions of this API process, one per environment: the
 * transport holds the messages waiting for the runner's next poll and the
 * open poll, the MCP client the pending requests. Process-local, like
 * `ActiveThreadRuns`, so remote environments need a single API instance;
 * after a restart runners open new sessions.
 */
@Injectable()
export class EnvironmentLinksRegistry implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EnvironmentLinksRegistry.name);
  private readonly links = new Map<UUID, EnvironmentLink>();
  private sweepTimer?: NodeJS.Timeout;

  onModuleInit(): void {
    this.sweepTimer = setInterval(() => this.sweep(), SWEEP_INTERVAL_MS);
    this.sweepTimer.unref();
  }

  onModuleDestroy(): void {
    clearInterval(this.sweepTimer);
    for (const environmentId of [...this.links.keys()]) this.end(environmentId);
  }

  /**
   * Ends the environment's previous session and opens a new one. The MCP
   * handshake completes only after the runner's first poll, so it is not
   * awaited here.
   */
  open(environmentId: UUID, credentialHash: string): string {
    this.end(environmentId);
    const link: EnvironmentLink = {
      environmentId,
      sessionId: randomUUID(),
      credentialHash,
      openedAt: Date.now(),
      transport: new LongPollClientTransport(),
      client: new Client({ name: 'ayunis-core', version: '1.0.0' }),
      initialized: false,
      handshake: Promise.resolve(),
    };
    this.links.set(environmentId, link);
    link.client.onclose = () => this.forget(link);
    link.client.onerror = (error) =>
      this.logger.debug(
        { environmentId, error: error.message },
        'Environment session error',
      );
    link.handshake = link.client.connect(link.transport).then(
      () => {
        link.initialized = true;
      },
      (error: unknown) => {
        if (this.links.get(environmentId) !== link) return;
        this.logger.warn(
          { environmentId, error: (error as Error).message },
          'Environment session ended before the MCP handshake completed',
        );
        this.end(environmentId, link.sessionId);
      },
    );
    return link.sessionId;
  }

  /** Ends the environment's session, or only `sessionId` when given. */
  end(environmentId: UUID, sessionId?: string): void {
    const link = this.links.get(environmentId);
    if (!link || (sessionId && link.sessionId !== sessionId)) return;
    this.forget(link);
    void link.client.close();
  }

  async poll(
    session: RunnerSession,
    request: PollRequest,
    signal: AbortSignal,
  ): Promise<PollResponse> {
    const link = this.linkOf(session);
    try {
      return await link.transport.poll(request, { signal });
    } catch (error) {
      throw this.sessionEndedOr(error);
    }
  }

  receive(session: RunnerSession, request: PostMessagesRequest): void {
    const link = this.linkOf(session);
    try {
      link.transport.receive(request);
    } catch (error) {
      throw this.sessionEndedOr(error);
    }
  }

  isOnline(environmentId: UUID): boolean {
    const link = this.links.get(environmentId);
    return link ? this.isLinkOnline(link) : false;
  }

  /** The MCP client of an online environment whose handshake completed. */
  client(environmentId: UUID): Client | null {
    const link = this.links.get(environmentId);
    if (!link?.initialized || !this.isLinkOnline(link)) return null;
    return link.client;
  }

  /**
   * The tools of an online environment, listed once per session; `null`
   * while it is offline. A session that just opened is waited for until its
   * handshake completes; when the runner opens a new session meanwhile, that
   * session's tools count. A failed listing is tried again on the next call.
   */
  async listTools(environmentId: UUID): Promise<EnvironmentTool[] | null> {
    const deadline = Date.now() + LIST_TOOLS_TIMEOUT_MS;
    let link = this.links.get(environmentId);
    while (link) {
      let tools: EnvironmentTool[] | null = null;
      try {
        tools = await this.toolsOf(link, deadline);
      } catch (error) {
        if (this.links.get(environmentId) === link) throw error;
      }
      const current = this.links.get(environmentId);
      if (current === link) return tools;
      link = Date.now() < deadline ? current : undefined;
    }
    return null;
  }

  private async toolsOf(
    link: EnvironmentLink,
    deadline: number,
  ): Promise<EnvironmentTool[] | null> {
    if (!link.initialized) {
      await untilDeadline(link.handshake, deadline, undefined);
    }
    if (!link.initialized || !this.isLinkOnline(link)) return null;
    if (link.tools === undefined) {
      // Shared by the runs of the session, so not bound to this run's time.
      const listing = link.client
        .listTools(undefined, { timeout: LIST_TOOLS_TIMEOUT_MS })
        .then(({ tools }) => tools.map(toEnvironmentTool));
      link.tools = listing;
      listing.catch(() => {
        if (link.tools === listing) link.tools = undefined;
      });
    }
    return untilDeadline(link.tools, deadline, null);
  }

  /** Ends sessions whose runner went offline, so their requests fail. */
  sweep(): void {
    const now = Date.now();
    for (const link of [...this.links.values()]) {
      const pastFirstPoll = now - link.openedAt >= ONLINE_WINDOW_MS;
      if (pastFirstPoll && !this.isLinkOnline(link)) {
        this.logger.log(
          { environmentId: link.environmentId },
          'Ending the session of an offline environment',
        );
        this.end(link.environmentId, link.sessionId);
      }
    }
  }

  private linkOf(session: RunnerSession): EnvironmentLink {
    const link = this.links.get(session.environmentId);
    if (
      link?.sessionId !== session.sessionId ||
      link.credentialHash !== session.credentialHash
    ) {
      throw new RunnerSessionEndedError();
    }
    return link;
  }

  private isLinkOnline(link: EnvironmentLink): boolean {
    return isRunnerOnline(link.transport.liveness());
  }

  private forget(link: EnvironmentLink): void {
    if (this.links.get(link.environmentId) === link) {
      this.links.delete(link.environmentId);
    }
  }

  private sessionEndedOr(error: unknown): unknown {
    return error instanceof SessionEndedError
      ? new RunnerSessionEndedError()
      : error;
  }
}

function toEnvironmentTool({
  name,
  description,
  inputSchema,
}: McpTool): EnvironmentTool {
  return {
    name,
    ...(description !== undefined && { description }),
    inputSchema: inputSchema,
  };
}

/** `promise`'s outcome, or `fallback` once `deadline` has passed. */
async function untilDeadline<T, F>(
  promise: Promise<T>,
  deadline: number,
  fallback: F,
): Promise<T | F> {
  let timer: NodeJS.Timeout | undefined;
  const expired = new Promise<F>((resolve) => {
    timer = setTimeout(
      () => resolve(fallback),
      Math.max(deadline - Date.now(), 0),
    );
  });
  try {
    return await Promise.race([promise, expired]);
  } finally {
    clearTimeout(timer);
  }
}
