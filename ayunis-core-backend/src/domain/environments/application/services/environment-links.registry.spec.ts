import { ONLINE_WINDOW_MS } from '@ayunis/environment-protocol';
import { LongPollServerTransport } from '@ayunis/environment-protocol/mcp-server';
import { McpServer } from '@modelcontextprotocol/server';
import { randomUUID } from 'crypto';
import { RunnerSessionEndedError } from 'src/domain/environments/application/environment-runner.errors';
import {
  EnvironmentLinksRegistry,
  type RunnerSession,
} from './environment-links.registry';

describe(EnvironmentLinksRegistry.name, () => {
  const environmentId = randomUUID();
  const credentialHash = 'credential-hash';
  let registry: EnvironmentLinksRegistry;
  let runner: LongPollServerTransport;
  let session: RunnerSession;

  let toolListings: number;

  async function connectRunner(
    toolName = 'read',
    beforeFirstPoll?: () => void,
    listingMs = 0,
  ): Promise<void> {
    session = {
      environmentId,
      credentialHash,
      sessionId: registry.open(environmentId, credentialHash),
    };
    beforeFirstPoll?.();
    runner = new LongPollServerTransport({
      poll: (request, signal) => registry.poll(session, request, signal),
      post: (request) => {
        registry.receive(session, request);
        return Promise.resolve();
      },
    });
    const mcp = new McpServer(
      { name: 'runner', version: '0.0.0' },
      { capabilities: { tools: {} } },
    );
    mcp.server.setRequestHandler('tools/list', async () => {
      toolListings += 1;
      if (listingMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, listingMs));
      }
      return { tools: [{ name: toolName, inputSchema: { type: 'object' } }] };
    });
    await mcp.connect(runner);
    await jest.advanceTimersByTimeAsync(0);
  }

  beforeEach(async () => {
    jest.useFakeTimers();
    toolListings = 0;
    registry = new EnvironmentLinksRegistry();
    await connectRunner();
  });

  afterEach(async () => {
    await runner.close();
    registry.onModuleDestroy();
    jest.useRealTimers();
  });

  it('shows the environment online while its runner polls', async () => {
    await jest.advanceTimersByTimeAsync(5 * ONLINE_WINDOW_MS);

    expect(registry.isOnline(environmentId)).toBe(true);
    expect(registry.client(environmentId)).not.toBeNull();
  });

  it('shows the environment offline 60 s after its runner stopped polling', async () => {
    await runner.close();

    await jest.advanceTimersByTimeAsync(ONLINE_WINDOW_MS - 1);
    expect(registry.isOnline(environmentId)).toBe(true);
    await jest.advanceTimersByTimeAsync(1);
    expect(registry.isOnline(environmentId)).toBe(false);
    expect(registry.client(environmentId)).toBeNull();
  });

  it('ends the session of a runner that stopped polling, so it has to open a new one', async () => {
    await runner.close();
    await jest.advanceTimersByTimeAsync(ONLINE_WINDOW_MS);

    registry.sweep();

    await expect(
      registry.poll(session, { ack: 0 }, new AbortController().signal),
    ).rejects.toThrow(RunnerSessionEndedError);
  });

  it('keeps the session of a runner that is still polling', async () => {
    await jest.advanceTimersByTimeAsync(2 * ONLINE_WINDOW_MS);

    registry.sweep();

    expect(registry.client(environmentId)).not.toBeNull();
  });

  // The runner reads its tools once at start, so every run of a session can
  // use the same list, and a restarted runner may offer different tools.
  it('lists the tools once per session and again for the next session', async () => {
    const listed = await Promise.all([
      registry.listTools(environmentId),
      registry.listTools(environmentId),
    ]);
    expect(await registry.listTools(environmentId)).toEqual(listed[0]);
    expect(toolListings).toBe(1);

    await runner.close();
    await connectRunner('bash');

    expect(await registry.listTools(environmentId)).toEqual([
      { name: 'bash', inputSchema: { type: 'object' } },
    ]);
    expect(toolListings).toBe(2);
  });

  // A run can start right after the runner opened its session.
  it('waits for the MCP handshake of a new session instead of reporting the environment offline', async () => {
    await runner.close();
    let listing: Promise<unknown> = Promise.resolve();

    await connectRunner('bash', () => {
      listing = registry.listTools(environmentId);
    });

    expect(await listing).toEqual([
      { name: 'bash', inputSchema: { type: 'object' } },
    ]);
  });

  it('reports the environment offline when the handshake does not complete within 10 s', async () => {
    const silent = randomUUID();
    registry.open(silent, credentialHash);

    const listing = registry.listTools(silent);
    await jest.advanceTimersByTimeAsync(10_000);

    expect(await listing).toBeNull();
  });

  it('lists the tools of a session that replaced the one it waited for', async () => {
    await runner.close();
    registry.open(environmentId, credentialHash);
    const listing = registry.listTools(environmentId);

    await connectRunner('bash');

    expect(await listing).toEqual([
      { name: 'bash', inputSchema: { type: 'object' } },
    ]);
  });

  it('bounds each run by its own 10 s while runs share one listing', async () => {
    await runner.close();
    const silent = registry.open(environmentId, credentialHash);
    const earlier = registry.listTools(environmentId);
    await jest.advanceTimersByTimeAsync(9_900);
    registry.end(environmentId, silent);
    let later: Promise<unknown> = Promise.resolve();
    await connectRunner(
      'bash',
      () => {
        later = registry.listTools(environmentId);
      },
      1_000,
    );

    await jest.advanceTimersByTimeAsync(1_000);

    await expect(later).resolves.toEqual([
      { name: 'bash', inputSchema: { type: 'object' } },
    ]);
    await expect(earlier).resolves.toBeNull();
  });
});
