import { LongPollServerTransport } from '@ayunis/environment-protocol/mcp-server';
import { McpServer, type ServerContext } from '@modelcontextprotocol/server';
import { randomUUID, type UUID } from 'crypto';
import {
  EnvironmentConnectionLostError,
  EnvironmentNotAccessibleError,
  EnvironmentOfflineError,
  EnvironmentToolCancelledError,
  EnvironmentToolTimeoutError,
} from 'src/domain/environments/application/environments.errors';
import type { AccessibleEnvironmentsService } from 'src/domain/environments/application/services/accessible-environments.service';
import { EnvironmentLinksRegistry } from 'src/domain/environments/application/services/environment-links.registry';
import { Environment } from 'src/domain/environments/domain/environment.entity';
import { CallEnvironmentToolCommand } from './call-environment-tool.command';
import { CallEnvironmentToolUseCase } from './call-environment-tool.use-case';

const ORG_ID = '11111111-1111-4111-8111-111111111111' as UUID;
const SECOND_MS = 1000;

/** A runner whose tools wait for the test, optionally reporting progress. */
class FakeRunner {
  readonly calls: { name: string; signal: AbortSignal }[] = [];
  private readonly results = new Map<string, () => void>();
  transport!: LongPollServerTransport;

  async connect(registry: EnvironmentLinksRegistry, environmentId: UUID) {
    const session = {
      environmentId,
      credentialHash: 'credential-hash',
      sessionId: registry.open(environmentId, 'credential-hash'),
    };
    this.transport = new LongPollServerTransport({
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
    mcp.server.setRequestHandler('tools/call', (request, ctx) =>
      this.call(request.params.name, ctx),
    );
    await mcp.connect(this.transport);
    await jest.advanceTimersByTimeAsync(0);
  }

  /** Lets the running call of the tool return. */
  finish(name: string): void {
    this.results.get(name)?.();
  }

  private async call(name: string, ctx: ServerContext) {
    const { signal } = ctx.mcpReq;
    this.calls.push({ name, signal });
    const progressToken = ctx.mcpReq._meta?.progressToken;
    const progress =
      name === 'bash' && progressToken !== undefined
        ? setInterval(() => {
            void ctx.mcpReq
              .notify({
                method: 'notifications/progress',
                params: { progressToken, progress: Date.now() },
              })
              .catch(() => undefined);
          }, SECOND_MS)
        : undefined;
    await new Promise<void>((resolve) => {
      this.results.set(name, resolve);
      signal.addEventListener('abort', () => resolve());
    });
    clearInterval(progress);
    if (name === 'refused') {
      return {
        content: [{ type: 'text' as const, text: 'The shell is off.' }],
        isError: true,
      };
    }
    return { content: [{ type: 'text' as const, text: `${name} done` }] };
  }
}

describe(CallEnvironmentToolUseCase.name, () => {
  const environment = new Environment({
    id: randomUUID(),
    orgId: ORG_ID,
    name: 'Ratsprotokolle',
  });
  let registry: EnvironmentLinksRegistry;
  let runner: FakeRunner;
  let accessible: Environment[];
  let useCase: CallEnvironmentToolUseCase;

  beforeEach(async () => {
    jest.useFakeTimers();
    registry = new EnvironmentLinksRegistry();
    accessible = [environment];
    useCase = new CallEnvironmentToolUseCase(
      {
        find: (id: UUID) =>
          Promise.resolve(accessible.find((env) => env.id === id) ?? null),
      } as unknown as AccessibleEnvironmentsService,
      registry,
    );
    runner = new FakeRunner();
    await runner.connect(registry, environment.id);
  });

  afterEach(async () => {
    await runner.transport.close();
    registry.onModuleDestroy();
    jest.useRealTimers();
  });

  const call = (name: string, signal?: AbortSignal) =>
    useCase.execute(
      new CallEnvironmentToolCommand(environment.id, name, {}, signal),
    );

  it('waits for a command that reports progress for longer than a minute', async () => {
    const result = call('bash');

    await jest.advanceTimersByTimeAsync(5 * 60 * SECOND_MS);
    runner.finish('bash');

    await expect(result).resolves.toEqual({
      isError: false,
      text: 'bash done',
    });
  });

  it('stops waiting for a call that reported nothing for a minute', async () => {
    const result = call('read');
    const outcome = expect(result).rejects.toThrow(EnvironmentToolTimeoutError);

    await jest.advanceTimersByTimeAsync(60 * SECOND_MS);

    await outcome;
  });

  it('stops waiting for a call after an hour even while it reports progress', async () => {
    const result = call('bash');
    const outcome = expect(result).rejects.toThrow(EnvironmentToolTimeoutError);

    await jest.advanceTimersByTimeAsync(60 * 60 * SECOND_MS);

    await outcome;
  });

  it('cancels the call on the runner when the run is cancelled', async () => {
    const run = new AbortController();
    const result = call('bash', run.signal);
    await jest.advanceTimersByTimeAsync(SECOND_MS);

    run.abort();

    await expect(result).rejects.toThrow(EnvironmentToolCancelledError);
    await jest.advanceTimersByTimeAsync(SECOND_MS);
    expect(runner.calls[0].signal.aborted).toBe(true);
  });

  it('reports a refusal of the host as the result of the call', async () => {
    const result = call('refused');
    await jest.advanceTimersByTimeAsync(SECOND_MS);
    runner.finish('refused');

    await expect(result).resolves.toEqual({
      isError: true,
      text: 'The shell is off.',
    });
  });

  it('fails a call whose session ends before the result arrives', async () => {
    const result = call('read');
    await jest.advanceTimersByTimeAsync(SECOND_MS);

    registry.end(environment.id);

    await expect(result).rejects.toThrow(EnvironmentConnectionLostError);
  });

  it('refuses a call of an offline environment at once', async () => {
    registry.end(environment.id);

    await expect(call('read')).rejects.toThrow(EnvironmentOfflineError);
  });

  it('never reaches the runner of an environment the user can no longer use', async () => {
    accessible = [];

    await expect(call('read')).rejects.toThrow(EnvironmentNotAccessibleError);
    await jest.advanceTimersByTimeAsync(SECOND_MS);
    expect(runner.calls).toEqual([]);
  });
});
