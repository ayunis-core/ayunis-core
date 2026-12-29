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

  beforeEach(async () => {
    jest.useFakeTimers();
    registry = new EnvironmentLinksRegistry();
    session = {
      environmentId,
      credentialHash,
      sessionId: registry.open(environmentId, credentialHash),
    };
    runner = new LongPollServerTransport({
      poll: (request, signal) => registry.poll(session, request, signal),
      post: (request) => {
        registry.receive(session, request);
        return Promise.resolve();
      },
    });
    await new McpServer({ name: 'runner', version: '0.0.0' }).connect(runner);
    await jest.advanceTimersByTimeAsync(0);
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
});
