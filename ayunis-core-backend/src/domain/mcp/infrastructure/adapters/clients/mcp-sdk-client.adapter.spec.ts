import {
  Client,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client';
import { McpSdkClientAdapter } from './mcp-sdk-client.adapter';
import { McpClientPoolService } from './mcp-client-pool.service';
import type { McpConnectionConfig } from 'src/domain/mcp/application/ports/mcp-client.port';
import {
  McpConnectionFailedError,
  McpConnectionTimeoutError,
  McpToolTimeoutError,
} from 'src/domain/mcp/application/mcp.errors';
import { MarketplaceMcpIntegration } from 'src/domain/mcp/domain/integrations/marketplace-mcp-integration.entity';
import { NoAuthMcpIntegrationAuth } from 'src/domain/mcp/domain/auth/no-auth-mcp-integration-auth.entity';
import { randomUUID } from 'crypto';
import { McpConnectionHealthService } from 'src/domain/mcp/application/services/mcp-connection-health.service';

jest.mock('@modelcontextprotocol/client', () => ({
  Client: jest.fn(),
  StreamableHTTPClientTransport: jest.fn(),
}));

const REQUEST_TIMEOUT = { timeout: 30000 };
const CAPABILITY_DISCOVERY_TIMEOUT = { timeout: 10000 };

describe('McpSdkClientAdapter', () => {
  let adapter: McpSdkClientAdapter;
  let clientPool: McpClientPoolService;
  let configService: { get: jest.Mock };
  let clientMock: {
    getServerCapabilities: jest.Mock;
    connect: jest.Mock;
    close: jest.Mock;
    listTools: jest.Mock;
    listResources: jest.Mock;
    listResourceTemplates: jest.Mock;
    listPrompts: jest.Mock;
    callTool: jest.Mock;
    readResource: jest.Mock;
    getPrompt: jest.Mock;
  };

  const config: McpConnectionConfig = {
    serverUrl: 'https://mcp.example.com/mcp',
    headers: { Authorization: 'Bearer token-value' },
    connectionScope: {
      orgId: randomUUID(),
      integrationId: randomUUID(),
      userId: randomUUID(),
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    clientMock = {
      getServerCapabilities: jest.fn().mockReturnValue({ tools: {} }),
      connect: jest.fn().mockResolvedValue(undefined),
      close: jest.fn().mockResolvedValue(undefined),
      listTools: jest.fn().mockResolvedValue({ tools: [] }),
      listResources: jest.fn().mockResolvedValue({ resources: [] }),
      listResourceTemplates: jest
        .fn()
        .mockResolvedValue({ resourceTemplates: [] }),
      listPrompts: jest.fn().mockResolvedValue({ prompts: [] }),
      callTool: jest.fn().mockResolvedValue({ content: [], isError: false }),
      readResource: jest.fn().mockResolvedValue({
        contents: [{ text: 'resource text', mimeType: 'text/plain' }],
      }),
      getPrompt: jest.fn().mockResolvedValue({ messages: [] }),
    };
    (Client as unknown as jest.Mock).mockImplementation(() => clientMock);

    clientPool = new McpClientPoolService();
    configService = { get: jest.fn().mockReturnValue(false) };
    adapter = new McpSdkClientAdapter(clientPool, configService as never);
  });

  afterEach(async () => {
    await clientPool.onModuleDestroy();
    jest.restoreAllMocks();
  });

  it('verifies replacement credentials on a fresh connection without closing a working pooled session', async () => {
    await adapter.listTools(config);
    const candidate = {
      ...clientMock,
      close: jest.fn().mockResolvedValue(undefined),
    };
    (Client as unknown as jest.Mock).mockImplementationOnce(() => candidate);
    await adapter.verifyCredentials({
      ...config,
      headers: { Authorization: 'Bearer candidate-token' },
    });
    expect(Client).toHaveBeenCalledTimes(2);
    expect(clientMock.close).not.toHaveBeenCalled();
    expect(candidate.close).toHaveBeenCalledTimes(1);
    await adapter.listTools(config);
    expect(Client).toHaveBeenCalledTimes(2);
  });

  it('closes a temporary client whose initialization rejects without exposing its response body', async () => {
    clientMock.connect.mockRejectedValue(
      Object.assign(new Error('candidate-token'), { status: 401 }),
    );
    await expect(adapter.verifyCredentials(config)).rejects.toMatchObject({
      code: 'MCP_CREDENTIALS_REJECTED',
    });
    expect(clientMock.close).toHaveBeenCalledTimes(1);
  });

  describe('listTools', () => {
    it('negotiates the newest supported MCP protocol revision', async () => {
      await adapter.listTools(config);

      expect(Client).toHaveBeenCalledWith(
        { name: 'ayunis-core', version: '1.0.0' },
        { versionNegotiation: { mode: 'auto', probe: { timeoutMs: 3000 } } },
      );
    });

    it('preserves self-hosted transport while passing configured headers', async () => {
      await adapter.listTools(config);

      expect(StreamableHTTPClientTransport).toHaveBeenCalledWith(
        new URL(config.serverUrl),
        {
          requestInit: { headers: config.headers },
          authProvider: undefined,
          onInsufficientScope: 'throw',
        },
      );
    });

    it('uses the guarded fetch boundary for all cloud transport requests', async () => {
      const guardedFetch = { fetch: jest.fn() };
      configService.get.mockReturnValue(true);
      adapter = new McpSdkClientAdapter(
        clientPool,
        configService as never,
        undefined,
        undefined,
        guardedFetch,
      );

      await adapter.listTools(config);

      expect(StreamableHTTPClientTransport).toHaveBeenCalledWith(
        new URL(config.serverUrl),
        expect.objectContaining({ fetch: guardedFetch.fetch }),
      );
      expect(configService.get).toHaveBeenCalledWith('app.isCloudHosted');
    });

    it('uses the guarded fetch boundary for OAuth transport requests', async () => {
      const integration = new MarketplaceMcpIntegration({
        orgId: randomUUID(),
        name: 'Council documents',
        serverUrl: config.serverUrl,
        auth: new NoAuthMcpIntegrationAuth(),
        marketplaceIdentifier: 'council-documents',
        configSchema: {
          authType: 'OAUTH',
          orgFields: [],
          userFields: [],
          oauth: { clientRegistration: 'automatic' },
        },
        orgConfigValues: {},
      });
      const authProvider = { tokens: jest.fn() };
      const providerFactory = {
        prepareRuntime: jest.fn().mockResolvedValue(authProvider),
      };
      const integrations = {
        findById: jest.fn().mockResolvedValue(integration),
      };
      const oauthFetch = { fetch: jest.fn() };
      adapter = new McpSdkClientAdapter(
        clientPool,
        configService as never,
        providerFactory as never,
        integrations as never,
        oauthFetch,
      );

      const userId = randomUUID();
      await adapter.listTools({
        serverUrl: config.serverUrl,
        connectionScope: {
          orgId: integration.orgId,
          integrationId: integration.id,
          userId,
        },
        oauth: {
          integrationId: integration.id,
          userId,
          orgId: integration.orgId,
        },
      });

      expect(StreamableHTTPClientTransport).toHaveBeenCalledWith(
        new URL(config.serverUrl),
        expect.objectContaining({
          authProvider,
          fetch: oauthFetch.fetch,
        }),
      );
    });

    it('uses the full timeout unless the caller supplies a shorter budget', async () => {
      await adapter.listTools(config);

      expect(clientMock.connect).toHaveBeenCalledWith(
        expect.anything(),
        REQUEST_TIMEOUT,
      );
      expect(clientMock.listTools).toHaveBeenCalledWith(
        undefined,
        REQUEST_TIMEOUT,
      );
    });

    it('enforces a caller-supplied discovery timeout', async () => {
      await adapter.listTools(config, CAPABILITY_DISCOVERY_TIMEOUT);

      expect(clientMock.connect).toHaveBeenCalledWith(
        expect.anything(),
        CAPABILITY_DISCOVERY_TIMEOUT,
      );
      expect(clientMock.listTools).toHaveBeenCalledWith(
        undefined,
        CAPABILITY_DISCOVERY_TIMEOUT,
      );
    });
  });

  describe('readResource', () => {
    it('returns every content item, text as text and blobs as base64 blobs', async () => {
      clientMock.readResource.mockResolvedValue({
        contents: [
          { uri: 'files://akte/index.txt', text: 'Akte 12' },
          {
            uri: 'files://akte/antrag.pdf',
            mimeType: 'application/pdf',
            blob: 'JVBERi0xLjc=',
            _meta: { size: 8 },
          },
        ],
      });

      const result = await adapter.readResource(config, 'files://akte');

      expect(result).toEqual({
        contents: [
          {
            uri: 'files://akte/index.txt',
            mimeType: undefined,
            text: 'Akte 12',
          },
          {
            uri: 'files://akte/antrag.pdf',
            mimeType: 'application/pdf',
            blob: 'JVBERi0xLjc=',
          },
        ],
      });
    });
  });

  describe('request timeout forwarding', () => {
    it('passes the timeout to listResources', async () => {
      await adapter.listResources(config, CAPABILITY_DISCOVERY_TIMEOUT);

      expect(clientMock.listResources).toHaveBeenCalledWith(
        undefined,
        CAPABILITY_DISCOVERY_TIMEOUT,
      );
    });

    it('passes the timeout to listResourceTemplates', async () => {
      await adapter.listResourceTemplates(config, CAPABILITY_DISCOVERY_TIMEOUT);

      expect(clientMock.listResourceTemplates).toHaveBeenCalledWith(
        undefined,
        CAPABILITY_DISCOVERY_TIMEOUT,
      );
    });

    it('passes the timeout to listPrompts', async () => {
      await adapter.listPrompts(config, CAPABILITY_DISCOVERY_TIMEOUT);

      expect(clientMock.listPrompts).toHaveBeenCalledWith(
        undefined,
        CAPABILITY_DISCOVERY_TIMEOUT,
      );
    });

    it('passes the timeout to callTool', async () => {
      await adapter.callTool(config, {
        toolName: 'search_registry',
        parameters: { query: 'water supply' },
      });

      expect(clientMock.callTool).toHaveBeenCalledWith(
        { name: 'search_registry', arguments: { query: 'water supply' } },
        REQUEST_TIMEOUT,
      );
    });

    it('passes the timeout to readResource', async () => {
      await adapter.readResource(config, 'file://static.txt');

      expect(clientMock.readResource).toHaveBeenCalledWith(
        { uri: 'file://static.txt' },
        REQUEST_TIMEOUT,
      );
    });

    it('passes the timeout to getPrompt', async () => {
      await adapter.getPrompt(config, 'summarize', { topic: 'roads' });

      expect(clientMock.getPrompt).toHaveBeenCalledWith(
        { name: 'summarize', arguments: { topic: 'roads' } },
        REQUEST_TIMEOUT,
      );
    });
  });

  describe('timeout and abort classification', () => {
    // The DOMException Node mints for AbortController.abort() — name
    // 'AbortError', numeric code 20 — the exact shape of AppSignal
    // incident "20: This operation was aborted".
    const buildDomAbortError = () =>
      new DOMException('This operation was aborted', 'AbortError');

    const buildSdkTimeoutError = () =>
      Object.assign(new Error('Request timed out'), {
        name: 'SdkError',
        code: 'REQUEST_TIMEOUT',
      });

    it('maps a raw AbortError from an operation to McpConnectionTimeoutError', async () => {
      clientMock.listTools.mockRejectedValue(buildDomAbortError());

      await expect(adapter.listTools(config)).rejects.toThrow(
        McpConnectionTimeoutError,
      );
    });

    it('maps an SDK request timeout during connect to McpConnectionTimeoutError', async () => {
      clientMock.connect.mockRejectedValue(buildSdkTimeoutError());

      await expect(adapter.listTools(config)).rejects.toThrow(
        McpConnectionTimeoutError,
      );
    });

    it('maps an SDK request timeout from an operation to McpConnectionTimeoutError', async () => {
      clientMock.listPrompts.mockRejectedValue(buildSdkTimeoutError());

      await expect(adapter.listPrompts(config)).rejects.toThrow(
        McpConnectionTimeoutError,
      );
    });

    it('maps a version-negotiation failure whose cause is an abort', async () => {
      const negotiationError = Object.assign(
        new Error('Version negotiation probe failed'),
        {
          name: 'SdkError',
          code: 'ERA_NEGOTIATION_FAILED',
          data: { cause: buildDomAbortError() },
        },
      );
      clientMock.connect.mockRejectedValue(negotiationError);

      await expect(adapter.listTools(config)).rejects.toThrow(
        McpConnectionTimeoutError,
      );
    });

    it('produces a user-presentable message naming the discovery budget', async () => {
      clientMock.listTools.mockRejectedValue(buildDomAbortError());

      await expect(
        adapter.listTools(config, CAPABILITY_DISCOVERY_TIMEOUT),
      ).rejects.toThrow(/did not respond within 10s/);
    });

    it('keeps the original error on the non-serialized cause', async () => {
      const abortError = buildDomAbortError();
      clientMock.listTools.mockRejectedValue(abortError);

      const mapped = await adapter.listTools(config).catch((e: unknown) => e);

      expect((mapped as Error).cause).toBe(abortError);
    });

    it('attaches privacy-safe operation diagnostics to classified timeouts', async () => {
      clientMock.listPrompts.mockRejectedValue(buildSdkTimeoutError());

      const mapped = await adapter
        .listPrompts(config, CAPABILITY_DISCOVERY_TIMEOUT)
        .catch((error: unknown) => error);

      expect(mapped).toBeInstanceOf(McpConnectionTimeoutError);
      expect((mapped as McpConnectionTimeoutError).metadata).toEqual({
        integrationId: config.connectionScope.integrationId,
        orgId: config.connectionScope.orgId,
        operation: 'listPrompts',
        serverHost: 'mcp.example.com',
        timeoutMs: 10000,
        underlyingCode: 'REQUEST_TIMEOUT',
        underlyingName: 'SdkError',
      });
    });
  });

  describe('connection failure classification', () => {
    // Undici wraps errno failures in `TypeError: fetch failed` with the
    // coded error on `cause` — the shape of incidents #409/#387.
    const buildFetchFailedError = (code: string, message: string) =>
      Object.assign(new TypeError('fetch failed'), {
        cause: Object.assign(new Error(message), { code }),
      });

    it('maps a DNS failure from an operation to McpConnectionFailedError', async () => {
      clientMock.listTools.mockRejectedValue(
        buildFetchFailedError(
          'EAI_AGAIN',
          'getaddrinfo EAI_AGAIN core-connect.ayunis.de',
        ),
      );

      await expect(adapter.listTools(config)).rejects.toThrow(
        McpConnectionFailedError,
      );
    });

    it('maps a connection reset during connect to McpConnectionFailedError', async () => {
      clientMock.connect.mockRejectedValue(
        buildFetchFailedError('ECONNRESET', 'socket hang up'),
      );

      await expect(adapter.listTools(config)).rejects.toThrow(
        McpConnectionFailedError,
      );
    });

    it('keeps the original error on the non-serialized cause', async () => {
      const transportError = buildFetchFailedError(
        'ECONNRESET',
        'socket hang up',
      );
      clientMock.listTools.mockRejectedValue(transportError);

      const mapped = await adapter.listTools(config).catch((e: unknown) => e);

      expect((mapped as Error).cause).toBe(transportError);
    });

    it('passes non-transport operation errors through unchanged', async () => {
      const protocolError = new Error('Method not found');
      clientMock.listTools.mockRejectedValue(protocolError);

      await expect(adapter.listTools(config)).rejects.toBe(protocolError);
    });

    // Timeout errnos outside the SDK's own codes must classify too: their
    // raw span duplicates are suppressed (AYC-616), so an unclassified
    // timeout would leave the outage invisible on soft-return paths.
    it('maps an undici headers timeout to McpConnectionTimeoutError', async () => {
      clientMock.listTools.mockRejectedValue(
        buildFetchFailedError(
          'UND_ERR_HEADERS_TIMEOUT',
          'Headers Timeout Error',
        ),
      );

      await expect(adapter.listTools(config)).rejects.toThrow(
        McpConnectionTimeoutError,
      );
    });

    it('maps an AbortSignal.timeout DOMException to McpConnectionTimeoutError', async () => {
      clientMock.listTools.mockRejectedValue(
        new DOMException(
          'The operation was aborted due to timeout',
          'TimeoutError',
        ),
      );

      await expect(adapter.listTools(config)).rejects.toThrow(
        McpConnectionTimeoutError,
      );
    });

    // A connected server whose tool outlives the budget is slow upstream,
    // not an outage (AYC-1120): it gets its own incident type.
    describe.each(['readResource', 'getPrompt'] as const)(
      '%s execution deadlines',
      (operation) => {
        const execute = (adapter: McpSdkClientAdapter): Promise<unknown> =>
          operation === 'readResource'
            ? adapter.readResource(
                { ...config, observationRevision: 'snapshot' },
                'fynn://guide',
              )
            : adapter.getPrompt(
                { ...config, observationRevision: 'snapshot' },
                'summarize',
                {},
              );

        it.each([
          new DOMException('Slow response', 'AbortError'),
          Object.assign(new Error('Slow response'), {
            code: 'REQUEST_TIMEOUT',
          }),
          Object.assign(new Error('Slow response'), { code: -32001 }),
          buildFetchFailedError('UND_ERR_HEADERS_TIMEOUT', 'Slow response'),
        ])(
          'does not store an execution deadline as a broken connection (%s)',
          async (error) => {
            clientMock[operation].mockRejectedValue(error);
            const record = jest.fn();
            const health = new McpConnectionHealthService({
              record,
              findForUser: jest.fn(),
            });
            await expect(
              health.observe(
                { ...config, observationRevision: 'snapshot' },
                () => execute(adapter),
              ),
            ).rejects.toBeInstanceOf(McpToolTimeoutError);
            expect(record).not.toHaveBeenCalled();
          },
        );

        it.each(['UND_ERR_CONNECT_TIMEOUT', 'ERR_SOCKET_CONNECTION_TIMEOUT'])(
          'keeps %s as a real connection timeout',
          async (code) => {
            clientMock[operation].mockRejectedValue(
              buildFetchFailedError(code, 'Connect timeout'),
            );
            await expect(execute(adapter)).rejects.toBeInstanceOf(
              McpConnectionTimeoutError,
            );
          },
        );

        it('keeps an initialization deadline as a real connection timeout', async () => {
          clientMock.connect.mockRejectedValue(
            new DOMException('Connect timeout', 'AbortError'),
          );
          await expect(execute(adapter)).rejects.toBeInstanceOf(
            McpConnectionTimeoutError,
          );
          expect(clientMock[operation]).not.toHaveBeenCalled();
        });
      },
    );

    it('maps a tool call that outlives the budget to McpToolTimeoutError', async () => {
      clientMock.callTool.mockRejectedValue(
        new DOMException('This operation was aborted', 'AbortError'),
      );

      const mapped = await adapter
        .callTool(config, { toolName: 'search', parameters: {} })
        .catch((error: unknown) => error);

      expect(mapped).toBeInstanceOf(McpToolTimeoutError);
      expect(mapped).not.toBeInstanceOf(McpConnectionTimeoutError);
      expect((mapped as McpToolTimeoutError).metadata).toEqual({
        integrationId: config.connectionScope.integrationId,
        orgId: config.connectionScope.orgId,
        operation: 'callTool',
        serverHost: 'mcp.example.com',
        timeoutMs: 30000,
        underlyingCode: 20,
        underlyingName: 'AbortError',
      });
    });

    it('maps a transport timeout during a tool call to McpToolTimeoutError', async () => {
      clientMock.callTool.mockRejectedValue(
        buildFetchFailedError(
          'UND_ERR_HEADERS_TIMEOUT',
          'Headers Timeout Error',
        ),
      );

      await expect(
        adapter.callTool(config, { toolName: 'search', parameters: {} }),
      ).rejects.toThrow(McpToolTimeoutError);
    });

    it.each(['UND_ERR_CONNECT_TIMEOUT', 'ERR_SOCKET_CONNECTION_TIMEOUT'])(
      'keeps a %s during a tool call as McpConnectionTimeoutError',
      async (code) => {
        clientMock.callTool.mockRejectedValue(
          buildFetchFailedError(code, 'Connection attempt timed out'),
        );

        const mapped = await adapter
          .callTool(config, { toolName: 'search', parameters: {} })
          .catch((error: unknown) => error);

        expect(mapped).toBeInstanceOf(McpConnectionTimeoutError);
        expect(mapped).not.toBeInstanceOf(McpToolTimeoutError);
      },
    );

    it('keeps a connect timeout before a tool call as McpConnectionTimeoutError', async () => {
      clientMock.connect.mockRejectedValue(
        new DOMException('This operation was aborted', 'AbortError'),
      );

      await expect(
        adapter.callTool(config, { toolName: 'search', parameters: {} }),
      ).rejects.toThrow(McpConnectionTimeoutError);
      expect(clientMock.callTool).not.toHaveBeenCalled();
    });

    it('keeps a connection failure during a tool call as McpConnectionFailedError', async () => {
      clientMock.callTool.mockRejectedValue(
        buildFetchFailedError('ECONNREFUSED', 'connect ECONNREFUSED'),
      );

      await expect(
        adapter.callTool(config, { toolName: 'search', parameters: {} }),
      ).rejects.toThrow(McpConnectionFailedError);
    });

    it("aborts the tool request when the caller's run is cancelled", async () => {
      const controller = new AbortController();
      let requestSignal: AbortSignal | undefined;
      // Mirrors the SDK: a request rejects once its signal aborts.
      clientMock.callTool.mockImplementation(
        (_request: unknown, options: { signal?: AbortSignal }) => {
          requestSignal = options.signal;
          return new Promise((_resolve, reject) => {
            options.signal?.addEventListener('abort', () =>
              reject(
                new DOMException('This operation was aborted', 'AbortError'),
              ),
            );
          });
        },
      );

      const call = adapter.callTool(config, {
        toolName: 'search',
        parameters: {},
        signal: controller.signal,
      });
      await new Promise((resolve) => setImmediate(resolve));
      controller.abort(new Error('Run consumer abandoned the stream'));

      await expect(call).rejects.toBeDefined();
      expect(requestSignal).toBe(controller.signal);
      expect(requestSignal?.aborted).toBe(true);
      expect(clientMock.connect).toHaveBeenCalledWith(
        expect.anything(),
        REQUEST_TIMEOUT,
      );
    });

    it('passes non-timeout errors through unchanged', async () => {
      const authError = Object.assign(new Error('Unauthorized'), {
        code: 401,
      });
      clientMock.listTools.mockRejectedValue(authError);

      await expect(adapter.listTools(config)).rejects.toBe(authError);
    });
  });

  describe('validateConnection', () => {
    it('keeps the full request timeout for explicit validation', async () => {
      await adapter.validateConnection(config);

      expect(clientMock.connect).toHaveBeenCalledWith(
        expect.anything(),
        REQUEST_TIMEOUT,
      );
      expect(clientMock.listTools).toHaveBeenCalledWith(
        undefined,
        REQUEST_TIMEOUT,
      );
    });

    it('reports the connection as valid when all listings succeed', async () => {
      await expect(adapter.validateConnection(config)).resolves.toEqual({
        valid: true,
      });
    });

    it('reports the underlying error message when a listing fails', async () => {
      clientMock.listResources.mockRejectedValue(
        new Error('MCP error -32001: Request timed out'),
      );

      await expect(adapter.validateConnection(config)).resolves.toEqual({
        valid: false,
        error: 'MCP error -32001: Request timed out',
      });
    });
  });
});
