import type { INestApplication } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { TransactionHost } from '@nestjs-cls/transactional';
import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import {
  ENVIRONMENT_PROTOCOL_VERSION,
  ENVIRONMENT_RUNNER_PATHS,
  pollResponseSchema,
  type EnvironmentManifest,
} from '@ayunis/environment-protocol';
import {
  LongPollServerTransport,
  SessionEndedError,
} from '@ayunis/environment-protocol/mcp-server';
import { fromJsonSchema, McpServer } from '@modelcontextprotocol/server';
import { randomUUID, type UUID } from 'crypto';
import type { AddressInfo } from 'net';
import { DataSource } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { UserRole } from 'src/common/context/role.object';
import { ContextService } from 'src/common/context/services/context.service';
import { getFromUserContext } from 'src/common/context/testing/context.fixtures';
import { sha256Hex } from 'src/common/util/sha256.util';
import { ApplicationErrorFilter } from 'src/common/filters/application-error.filter';
import { FeatureFlag } from 'src/config/feature-flag';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { EnvironmentRunnerGuard } from 'src/domain/environments/application/guards/environment-runner.guard';
import { EnvironmentsRepository } from 'src/domain/environments/application/ports/environments.repository.port';
import { EnvironmentCredentialFactory } from 'src/domain/environments/application/services/environment-credential.factory';
import { EnvironmentLinksRegistry } from 'src/domain/environments/application/services/environment-links.registry';
import { EnvironmentRunnerAccessService } from 'src/domain/environments/application/services/environment-runner-access.service';
import { AuthenticateEnvironmentRunnerUseCase } from 'src/domain/environments/application/use-cases/authenticate-environment-runner/authenticate-environment-runner.use-case';
import { DeleteEnvironmentCommand } from 'src/domain/environments/application/use-cases/delete-environment/delete-environment.command';
import { DeleteEnvironmentUseCase } from 'src/domain/environments/application/use-cases/delete-environment/delete-environment.use-case';
import { DisconnectEnvironmentCommand } from 'src/domain/environments/application/use-cases/disconnect-environment/disconnect-environment.command';
import { DisconnectEnvironmentUseCase } from 'src/domain/environments/application/use-cases/disconnect-environment/disconnect-environment.use-case';
import { OpenEnvironmentSessionUseCase } from 'src/domain/environments/application/use-cases/open-environment-session/open-environment-session.use-case';
import { PollEnvironmentSessionUseCase } from 'src/domain/environments/application/use-cases/poll-environment-session/poll-environment-session.use-case';
import { ReceiveEnvironmentMessagesUseCase } from 'src/domain/environments/application/use-cases/receive-environment-messages/receive-environment-messages.use-case';
import { RegisterEnvironmentRunnerUseCase } from 'src/domain/environments/application/use-cases/register-environment-runner/register-environment-runner.use-case';
import { Environment } from 'src/domain/environments/domain/environment.entity';
import { PostgresEnvironmentsRepository } from 'src/domain/environments/infrastructure/persistence/postgres/postgres-environments.repository';
import { EnvironmentRecord } from 'src/domain/environments/infrastructure/persistence/postgres/schema/environment.record';
import { environmentEntitySchemas } from 'src/domain/environments/testing/environment-schemas.fixtures';
import { createResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/testing/feature-flags.fixtures';
import { ResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.use-case';
import { AssertCachedOrgActiveUseCase } from 'src/iam/orgs/application/use-cases/assert-cached-org-active/assert-cached-org-active.use-case';
import { OrgRecord } from 'src/iam/orgs/infrastructure/persistence/local/schema/org.record';
import { EnvironmentRunnerController } from './environment-runner.controller';

const MANIFEST: EnvironmentManifest = {
  capabilities: { files: 'read-only', shell: false },
  tools: [{ name: 'echo', description: 'Echoes the text' }],
  instructions: '# Ratsprotokolle\n\nProtokolle des Gemeinderats seit 2010.',
  skills: [
    {
      name: 'protokoll-suche',
      description: 'Sucht in den Protokollen',
      path: '/workspace/.agents/skills/protokoll-suche/SKILL.md',
    },
  ],
  invalidItems: [
    {
      kind: 'plugin',
      path: '/plugins/ris',
      reason: 'plugin.json is missing',
    },
  ],
  warnings: [
    {
      name: 'ratsinfo',
      path: '/plugins/ratsinfo/hooks.json',
      message:
        'Hooks are not supported by the environment runner; hooks.json is ignored.',
    },
  ],
};

const FAST_BACKOFF = {
  initialDelayMs: 10,
  maxDelayMs: 50,
  multiplier: 2,
  jitter: 0,
};

interface HttpResult {
  status: number;
  body: Record<string, unknown> | null;
}

interface ConnectedRunner {
  sessionId: string;
  transport: LongPollServerTransport;
  server: McpServer;
  /** Resolves when Core ended the session. */
  ended: Promise<void>;
}

describe('Environment runner endpoints', () => {
  let app: INestApplication;
  let baseUrl: string;
  let dataSource: DataSource;
  let schemaName: string;
  let repository: PostgresEnvironmentsRepository;
  let links: EnvironmentLinksRegistry;
  const enabledOrgs = new Set<UUID>();
  let contextOrgId: UUID;
  const cleanups: (() => Promise<void>)[] = [];

  beforeAll(async () => {
    schemaName = `environment_runner_${randomUUID().replaceAll('-', '')}`;
    dataSource = new DataSource({
      ...(typeormConfigRaw as PostgresConnectionOptions),
      schema: schemaName,
      entities: environmentEntitySchemas,
      migrations: [],
      migrationsRun: false,
      logging: false,
    });
    await dataSource.initialize();
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.createSchema(schemaName, true);
    await queryRunner.release();
    await dataSource.synchronize();
    repository = new PostgresEnvironmentsRepository(
      dataSource.getRepository(EnvironmentRecord),
      {
        tx: dataSource.manager,
      } as unknown as TransactionHost<TransactionalAdapterTypeOrm>,
    );

    const resolveFlags = createResolveFeatureFlagsUseCase({});
    (resolveFlags.execute as jest.Mock).mockImplementation(
      (query: { orgId: UUID }) =>
        createResolveFeatureFlagsUseCase(
          enabledOrgs.has(query.orgId)
            ? { [query.orgId]: [FeatureFlag.RemoteEnvironments] }
            : {},
        ).execute(query),
    );

    const module = await Test.createTestingModule({
      controllers: [EnvironmentRunnerController],
      providers: [
        { provide: APP_FILTER, useClass: ApplicationErrorFilter },
        { provide: EnvironmentsRepository, useValue: repository },
        { provide: ResolveFeatureFlagsUseCase, useValue: resolveFlags },
        {
          provide: AssertCachedOrgActiveUseCase,
          useValue: { execute: () => Promise.resolve() },
        },
        {
          provide: ContextService,
          useValue: {
            get: (key: string) =>
              getFromUserContext({
                orgId: contextOrgId,
                role: UserRole.ADMIN,
              })(key),
          },
        },
        EnvironmentCredentialFactory,
        EnvironmentLinksRegistry,
        EnvironmentRunnerAccessService,
        EnvironmentRunnerGuard,
        RegisterEnvironmentRunnerUseCase,
        AuthenticateEnvironmentRunnerUseCase,
        OpenEnvironmentSessionUseCase,
        PollEnvironmentSessionUseCase,
        ReceiveEnvironmentMessagesUseCase,
        DisconnectEnvironmentUseCase,
        DeleteEnvironmentUseCase,
      ],
    }).compile();

    app = module.createNestApplication({ logger: false });
    app.setGlobalPrefix('api');
    await app.listen(0, '127.0.0.1');
    const { port } = app.getHttpServer().address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}/api`;
    links = app.get(EnvironmentLinksRegistry);
  }, 30_000);

  afterEach(async () => {
    for (const cleanup of cleanups.splice(0)) await cleanup();
  });

  afterAll(async () => {
    await app?.close();
    if (!dataSource?.isInitialized) return;
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.dropSchema(schemaName, true, true);
    await queryRunner.release();
    await dataSource.destroy();
  }, 30_000);

  async function post(
    path: string,
    body: unknown,
    credential?: string,
    signal?: AbortSignal,
  ): Promise<HttpResult> {
    const response = await fetch(`${baseUrl}/${path}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(credential && { authorization: `Bearer ${credential}` }),
      },
      body: JSON.stringify(body),
      signal,
    });
    const text = await response.text();
    return {
      status: response.status,
      body: text ? (JSON.parse(text) as Record<string, unknown>) : null,
    };
  }

  async function newOrg({ enabled = true } = {}): Promise<UUID> {
    const id = randomUUID();
    await dataSource.getRepository(OrgRecord).insert({ id, name: 'Stadt' });
    if (enabled) enabledOrgs.add(id);
    return id;
  }

  /** An environment with an unused setup token, as an admin creates it. */
  async function newEnvironment(
    orgId: UUID,
    { expiresInMs = Environment.SETUP_TOKEN_TTL_MS } = {},
  ): Promise<{ environment: Environment; setupToken: string }> {
    const setupToken = randomUUID();
    const environment = new Environment({
      orgId,
      name: `Ratsprotokolle ${randomUUID()}`,
      setupTokenHash: sha256Hex(setupToken),
      setupTokenExpiresAt: new Date(Date.now() + expiresInMs),
    });
    expect((await repository.create(environment)).status).toBe('ok');
    return { environment, setupToken };
  }

  async function issueSetupToken(environment: Environment): Promise<string> {
    const setupToken = randomUUID();
    await repository.replaceSetupToken(environment.id, environment.orgId, {
      hash: sha256Hex(setupToken),
      expiresAt: new Date(Date.now() + Environment.SETUP_TOKEN_TTL_MS),
    });
    return setupToken;
  }

  function register(setupToken: string): Promise<HttpResult> {
    return post(ENVIRONMENT_RUNNER_PATHS.register, {
      protocolVersion: ENVIRONMENT_PROTOCOL_VERSION,
      runnerVersion: '0.1.0',
      setupToken,
    });
  }

  async function registeredCredential(setupToken: string): Promise<string> {
    const result = await register(setupToken);
    expect(result.status).toBe(200);
    return result.body?.credential as string;
  }

  function openSession(
    credential: string,
    manifest: EnvironmentManifest = MANIFEST,
  ): Promise<HttpResult> {
    return post(
      ENVIRONMENT_RUNNER_PATHS.openSession,
      {
        protocolVersion: ENVIRONMENT_PROTOCOL_VERSION,
        runnerVersion: '0.1.0',
        manifest,
      },
      credential,
    );
  }

  function createServer(): McpServer {
    const server = new McpServer({ name: 'runner', version: '0.0.0' });
    server.registerTool(
      'echo',
      {
        description: 'Echoes the text',
        inputSchema: fromJsonSchema<{ text: string }>({
          type: 'object',
          properties: { text: { type: 'string' } },
          required: ['text'],
        }),
      },
      ({ text }) => ({ content: [{ type: 'text', text }] }),
    );
    return server;
  }

  /** Throws like a runner does for the answers that end its session. */
  function readAnswer(result: HttpResult): void {
    if (result.status === 409 || result.status === 401) {
      throw new SessionEndedError(String(result.body?.code));
    }
    if (result.status >= 300) throw new Error(`HTTP ${result.status}`);
  }

  /** Opens a session and serves an in-process MCP server over it. */
  async function connectRunner(
    credential: string,
    manifest: EnvironmentManifest = MANIFEST,
  ): Promise<ConnectedRunner> {
    const opened = await openSession(credential, manifest);
    expect(opened.status).toBe(200);
    const sessionId = opened.body?.sessionId as string;
    const transport = new LongPollServerTransport({
      backoff: FAST_BACKOFF,
      poll: async (request, signal) => {
        const result = await post(
          ENVIRONMENT_RUNNER_PATHS.poll(sessionId),
          request,
          credential,
          signal,
        );
        readAnswer(result);
        return pollResponseSchema.parse(result.body);
      },
      post: async (request, signal) => {
        readAnswer(
          await post(
            ENVIRONMENT_RUNNER_PATHS.postMessages(sessionId),
            request,
            credential,
            signal,
          ),
        );
      },
    });
    const ended = new Promise<void>((resolve) => {
      transport.onclose = resolve;
    });
    const server = createServer();
    await server.connect(transport);
    cleanups.push(() => server.close());
    return { sessionId, transport, server, ended };
  }

  async function eventually<T>(
    read: () => T | null | undefined,
    timeoutMs = 5_000,
  ): Promise<T> {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      const value = read();
      if (value) return value;
      if (Date.now() > deadline) throw new Error('Timed out waiting');
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
  }

  describe('register', () => {
    it('exchanges a valid setup token exactly once, even for two concurrent attempts', async () => {
      const { setupToken } = await newEnvironment(await newOrg());

      const attempts = await Promise.all([
        register(setupToken),
        register(setupToken),
      ]);
      const again = await register(setupToken);

      expect(
        attempts.map((result) => result.status).sort((a, b) => a - b),
      ).toEqual([200, 401]);
      expect(attempts.find((result) => result.status === 401)?.body?.code).toBe(
        'invalid_setup_token',
      );
      expect(again).toMatchObject({
        status: 401,
        body: { code: 'invalid_setup_token' },
      });
    });

    it('refuses an expired and an unknown setup token', async () => {
      const orgId = await newOrg();
      const { setupToken } = await newEnvironment(orgId, { expiresInMs: -1 });

      expect(await register(setupToken)).toMatchObject({
        status: 401,
        body: { code: 'invalid_setup_token' },
      });
      expect(await register(randomUUID())).toMatchObject({
        status: 401,
        body: { code: 'invalid_setup_token' },
      });
    });

    it('rejects an unsupported protocol version with a message that says what to update', async () => {
      const { setupToken } = await newEnvironment(await newOrg());

      const result = await post(ENVIRONMENT_RUNNER_PATHS.register, {
        protocolVersion: ENVIRONMENT_PROTOCOL_VERSION + 1,
        runnerVersion: '9.0.0',
        setupToken,
      });

      expect(result.status).toBe(400);
      expect(result.body).toMatchObject({
        code: 'unsupported_protocol_version',
        supportedProtocolVersions: [ENVIRONMENT_PROTOCOL_VERSION],
      });
      expect(result.body?.message).toContain('Update Ayunis');
      expect((await register(setupToken)).status).toBe(200);
    });
  });

  describe('sessions', () => {
    it("carries MCP between Core and the runner's server and shows the runner online while it polls", async () => {
      const orgId = await newOrg();
      const { environment, setupToken } = await newEnvironment(orgId);
      await connectRunner(await registeredCredential(setupToken));

      const client = await eventually(() => links.client(environment.id));
      const { tools } = await client.listTools();
      const result = await client.callTool({
        name: 'echo',
        arguments: { text: 'Hallenbad 2024' },
      });

      expect(tools.map((tool) => tool.name)).toEqual(['echo']);
      expect(result.content).toEqual([
        { type: 'text', text: 'Hallenbad 2024' },
      ]);
      expect(links.isOnline(environment.id)).toBe(true);
      const stored = await repository.findByIdInOrg(environment.id, orgId);
      expect(stored?.manifest).toEqual(MANIFEST);
      expect(stored?.lastSeenAt).not.toBeNull();
    });

    it('rejects an unsupported protocol version when opening a session', async () => {
      const { setupToken } = await newEnvironment(await newOrg());
      const credential = await registeredCredential(setupToken);

      const result = await post(
        ENVIRONMENT_RUNNER_PATHS.openSession,
        {
          protocolVersion: ENVIRONMENT_PROTOCOL_VERSION + 1,
          runnerVersion: '9.0.0',
          manifest: MANIFEST,
        },
        credential,
      );

      expect(result).toMatchObject({
        status: 400,
        body: { code: 'unsupported_protocol_version' },
      });
    });

    it('ends the previous session when the runner opens a new one', async () => {
      const { environment, setupToken } = await newEnvironment(await newOrg());
      const credential = await registeredCredential(setupToken);
      const first = await connectRunner(credential);
      await eventually(() => links.client(environment.id));

      const second = await connectRunner(credential);

      await first.ended;
      expect(second.transport.closed).toBe(false);
      const client = await eventually(() => links.client(environment.id));
      await expect(client.listTools()).resolves.toBeDefined();
    });
  });

  describe('ending a connection', () => {
    async function connected() {
      const orgId = await newOrg();
      const { environment, setupToken } = await newEnvironment(orgId);
      const credential = await registeredCredential(setupToken);
      const runner = await connectRunner(credential);
      await eventually(() => links.client(environment.id));
      return { orgId, environment, credential, runner };
    }

    it('a new registration replaces the credential and ends its session', async () => {
      const { environment, credential, runner } = await connected();

      await registeredCredential(await issueSetupToken(environment));

      await runner.ended;
      expect(await openSession(credential)).toMatchObject({
        status: 401,
        body: { code: 'invalid_credential' },
      });
    });

    it('disconnecting revokes the credential and ends the session', async () => {
      const { orgId, environment, credential, runner } = await connected();

      contextOrgId = orgId;
      await app
        .get(DisconnectEnvironmentUseCase)
        .execute(new DisconnectEnvironmentCommand(environment.id));

      await runner.ended;
      expect(links.isOnline(environment.id)).toBe(false);
      expect(await openSession(credential)).toMatchObject({
        status: 401,
        body: { code: 'invalid_credential' },
      });
      expect(
        await post(
          ENVIRONMENT_RUNNER_PATHS.poll(runner.sessionId),
          { ack: 0 },
          credential,
        ),
      ).toMatchObject({ status: 401, body: { code: 'invalid_credential' } });
    });

    it('deleting the environment ends the session and the runner can no longer connect', async () => {
      const { orgId, environment, credential, runner } = await connected();

      contextOrgId = orgId;
      await app
        .get(DeleteEnvironmentUseCase)
        .execute(new DeleteEnvironmentCommand(environment.id));

      await runner.ended;
      expect(await openSession(credential)).toMatchObject({
        status: 401,
        body: { code: 'invalid_credential' },
      });
    });
  });

  describe('organizations', () => {
    it("a credential of one organization reaches no session of another organization's environment", async () => {
      const orgA = await newOrg();
      const orgB = await newOrg();
      const a = await newEnvironment(orgA);
      const b = await newEnvironment(orgB);
      const credentialA = await registeredCredential(a.setupToken);
      const runnerB = await connectRunner(
        await registeredCredential(b.setupToken),
      );
      const clientB = await eventually(() => links.client(b.environment.id));

      const poll = await post(
        ENVIRONMENT_RUNNER_PATHS.poll(runnerB.sessionId),
        { ack: 0 },
        credentialA,
      );
      const injected = await post(
        ENVIRONMENT_RUNNER_PATHS.postMessages(runnerB.sessionId),
        {
          messages: [
            {
              seq: 1_000,
              message: {
                jsonrpc: '2.0',
                id: 1,
                result: { content: [{ type: 'text', text: 'injected' }] },
              },
            },
          ],
        },
        credentialA,
      );
      await openSession(credentialA, { ...MANIFEST, tools: [] });

      expect(poll).toMatchObject({
        status: 409,
        body: { code: 'session_ended' },
      });
      expect(injected).toMatchObject({
        status: 409,
        body: { code: 'session_ended' },
      });
      expect(runnerB.transport.closed).toBe(false);
      await expect(
        clientB.callTool({ name: 'echo', arguments: { text: 'B' } }),
      ).resolves.toMatchObject({ content: [{ type: 'text', text: 'B' }] });
      const storedB = await repository.findByIdInOrg(b.environment.id, orgB);
      expect(storedB?.manifest).toEqual(MANIFEST);
    });
  });

  describe('feature flag', () => {
    it('answers 404 while the flag is off and keeps the setup token for when it is on', async () => {
      const orgId = await newOrg({ enabled: false });
      const { setupToken } = await newEnvironment(orgId);

      const whileOff = await register(setupToken);
      enabledOrgs.add(orgId);
      const whileOn = await register(setupToken);

      expect(whileOff.status).toBe(404);
      expect(whileOn.status).toBe(200);
    });

    it('ends the session of a connected runner when the flag goes off, and lets it connect again when it is back on', async () => {
      const orgId = await newOrg();
      const { environment, setupToken } = await newEnvironment(orgId);
      const credential = await registeredCredential(setupToken);
      const runner = await connectRunner(credential);
      await eventually(() => links.client(environment.id));

      enabledOrgs.delete(orgId);
      const poll = await post(
        ENVIRONMENT_RUNNER_PATHS.poll(runner.sessionId),
        { ack: 0 },
        credential,
      );

      expect(poll.status).toBe(404);
      expect(links.isOnline(environment.id)).toBe(false);
      expect(links.client(environment.id)).toBeNull();
      expect((await openSession(credential)).status).toBe(404);

      // A poll that arrived after the flag went off got 404 and is retried, so
      // the runner learns that its session ended only once the flag is back on.
      enabledOrgs.add(orgId);
      await runner.ended;
      await connectRunner(credential);
      await expect(
        eventually(() => links.client(environment.id)),
      ).resolves.toBeDefined();
    });
  });
});
