import { Injectable, Optional, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  type Client,
  StreamableHTTPClientTransport,
  type StreamableHTTPClientTransportOptions,
} from '@modelcontextprotocol/client';
import {
  McpClientPort,
  McpConnectionConfig,
  McpConnectionScope,
  McpTool,
  McpResource,
  McpPrompt,
  McpToolCall,
  McpToolResult,
  McpRequestOptions,
  McpResourceReadResult,
} from 'src/domain/mcp/application/ports/mcp-client.port';
import { McpOAuthProviderFactory } from './mcp-oauth-provider.factory';
import { McpIntegrationsRepositoryPort } from 'src/domain/mcp/application/ports/mcp-integrations.repository.port';
import { SchemaConfiguredMcpIntegration } from 'src/domain/mcp/domain/integrations/schema-configured-mcp-integration.entity';
import type { UUID } from 'crypto';
import { McpOAuthFetchPort } from 'src/domain/mcp/application/ports/mcp-oauth-fetch.port';
import {
  McpConnectionFailedError,
  McpConnectionTimeoutError,
  McpToolTimeoutError,
} from 'src/domain/mcp/application/mcp.errors';
import { classifyTransportError } from 'src/common/errors/provider-transport-error.classifier';
import { ProviderFailureClass } from 'src/common/errors/provider.errors';
import { McpClientPoolService } from './mcp-client-pool.service';
import { verifyMcpCredentials } from './verify-mcp-credentials';
import { connectMcpClient } from './connect-mcp-client';

/**
 * Node's AbortController.abort() mints a DOMException with name 'AbortError'
 * and numeric code 20 (DOMException.ABORT_ERR); the MCP SDK signals its own
 * request timeouts as SdkError with string code 'REQUEST_TIMEOUT', and wraps
 * version-negotiation probe failures with the original abort on `data.cause`.
 * The protocol-level timeout answer is JSON-RPC error -32001.
 */
const SDK_TIMEOUT_CODES: ReadonlySet<unknown> = new Set([
  20,
  'REQUEST_TIMEOUT',
  -32001,
]);
const MAX_CAUSE_DEPTH = 4;

function serverHost(serverUrl: string): string {
  try {
    return new URL(serverUrl).hostname;
  } catch {
    return 'invalid-url';
  }
}

function isTimeoutOrAbortError(error: unknown, depth = 0): boolean {
  if (depth >= MAX_CAUSE_DEPTH || typeof error !== 'object' || error === null) {
    return false;
  }
  const candidate = error as {
    name?: unknown;
    code?: unknown;
    cause?: unknown;
    data?: unknown;
  };
  if (
    candidate.name === 'AbortError' ||
    SDK_TIMEOUT_CODES.has(candidate.code)
  ) {
    return true;
  }
  const dataCause =
    typeof candidate.data === 'object' && candidate.data !== null
      ? (candidate.data as { cause?: unknown }).cause
      : undefined;
  return (
    isTimeoutOrAbortError(candidate.cause, depth + 1) ||
    isTimeoutOrAbortError(dataCause, depth + 1)
  );
}

/**
 * Adapter that wraps @modelcontextprotocol/sdk to provide MCP client functionality.
 *
 * Reuses connections with the same server and authentication configuration,
 * closing them after one minute without an active operation. Capability
 * discovery uses a 10-second timeout so an unavailable integration does not
 * hold up a run; explicit validation and runtime operations retain 30 seconds.
 *
 * Uses Streamable HTTP transport for HTTP-based connections (MCP protocol 2024-11-05+).
 */
@Injectable()
export class McpSdkClientAdapter extends McpClientPort {
  private readonly logger = new Logger(McpSdkClientAdapter.name);

  private readonly requestOptions = { timeout: 30000 };

  constructor(
    private readonly clientPool: McpClientPoolService,
    private readonly configService: ConfigService,
    @Optional() private readonly oauthProviderFactory?: McpOAuthProviderFactory,
    @Optional() private readonly integrations?: McpIntegrationsRepositoryPort,
    @Optional() private readonly oauthFetch?: McpOAuthFetchPort,
  ) {
    super();
  }

  async listTools(
    config: McpConnectionConfig,
    options: McpRequestOptions = this.requestOptions,
  ): Promise<McpTool[]> {
    return this.withClient(
      config,
      async (client) => {
        const result = await client.listTools(undefined, options);
        return result.tools;
      },
      options,
      'listTools',
    );
  }

  async listResources(
    config: McpConnectionConfig,
    options: McpRequestOptions = this.requestOptions,
  ): Promise<McpResource[]> {
    return this.withClient(
      config,
      async (client) => {
        const result = await client.listResources(undefined, options);
        return result.resources;
      },
      options,
      'listResources',
    );
  }

  async listResourceTemplates(
    config: McpConnectionConfig,
    options: McpRequestOptions = this.requestOptions,
  ): Promise<McpResource[]> {
    return this.withClient(
      config,
      async (client) => {
        const result = await client.listResourceTemplates(undefined, options);
        return result.resourceTemplates.map((resourceTemplate) => ({
          uri: resourceTemplate.uriTemplate,
          name: resourceTemplate.name,
          description: resourceTemplate.description,
          mimeType: resourceTemplate.mimeType,
        }));
      },
      options,
      'listResourceTemplates',
    );
  }

  async listPrompts(
    config: McpConnectionConfig,
    options: McpRequestOptions = this.requestOptions,
  ): Promise<McpPrompt[]> {
    return this.withClient(
      config,
      async (client) => {
        const result = await client.listPrompts(undefined, options);
        return result.prompts;
      },
      options,
      'listPrompts',
    );
  }

  async callTool(
    config: McpConnectionConfig,
    call: McpToolCall,
  ): Promise<McpToolResult> {
    const requestOptions = { ...this.requestOptions, signal: call.signal };
    return this.withClient(
      config,
      async (client) => {
        const result = await client
          .callTool(
            { name: call.toolName, arguments: call.parameters },
            requestOptions,
          )
          .catch((error: unknown) => {
            throw (
              this.toExecutionTimeoutError(error, config, 'callTool') ?? error
            );
          });

        return {
          content: result.content,
          isError: Boolean(result.isError),
        };
      },
      this.requestOptions,
      'callTool',
    );
  }

  /**
   * Tools, resources and prompts share the execution-timeout category; only
   * connection setup failures indicate an unavailable server.
   * A fresh HTTP request can still need a new socket, so explicit connection
   * timeouts fall through to the outage classifier (AYC-1120).
   */
  private toExecutionTimeoutError(
    error: unknown,
    config: McpConnectionConfig,
    operation: string,
  ): McpToolTimeoutError | undefined {
    const transport = classifyTransportError(error);
    if (
      transport?.code === 'ERR_SOCKET_CONNECTION_TIMEOUT' ||
      transport?.code === 'UND_ERR_CONNECT_TIMEOUT'
    ) {
      return undefined;
    }
    if (
      !isTimeoutOrAbortError(error) &&
      transport?.failureClass !== ProviderFailureClass.TIMEOUT
    ) {
      return undefined;
    }
    const { timeout } = this.requestOptions;
    return new McpToolTimeoutError(
      config.serverUrl,
      timeout,
      error,
      this.buildOperationErrorMetadata(
        error,
        config,
        timeout,
        operation,
        transport?.code,
      ),
    );
  }

  async readResource(
    config: McpConnectionConfig,
    uri: string,
    parameters?: Record<string, unknown>,
  ): Promise<McpResourceReadResult> {
    return this.withClient(
      config,
      async (client) => {
        const request = parameters ? { uri, arguments: parameters } : { uri };

        const result = await client
          .readResource(request, this.requestOptions)
          .catch((error: unknown) => {
            throw (
              this.toExecutionTimeoutError(error, config, 'readResource') ??
              error
            );
          });

        return {
          contents: result.contents.map((item) =>
            'text' in item
              ? { uri: item.uri, mimeType: item.mimeType, text: item.text }
              : { uri: item.uri, mimeType: item.mimeType, blob: item.blob },
          ),
        };
      },
      this.requestOptions,
      'readResource',
    );
  }

  async getPrompt(
    config: McpConnectionConfig,
    name: string,
    args: Record<string, string>,
  ): Promise<{ messages: unknown[] }> {
    return this.withClient(
      config,
      async (client) => {
        const result = await client
          .getPrompt(
            {
              name,
              arguments: args,
            },
            this.requestOptions,
          )
          .catch((error: unknown) => {
            throw (
              this.toExecutionTimeoutError(error, config, 'getPrompt') ?? error
            );
          });

        return {
          messages: result.messages,
        };
      },
      this.requestOptions,
      'getPrompt',
    );
  }

  /**
   * Classified MCP errors keep SDK timeouts and transport aborts from escaping
   * raw (AYC-651). Tool deadlines map in the callback; connectivity maps here.
   */
  private async withClient<T>(
    config: McpConnectionConfig,
    operation: (client: Client) => Promise<T>,
    requestOptions = this.requestOptions,
    operationName = 'unknown',
  ): Promise<T> {
    try {
      return await this.clientPool.withClient(
        config,
        () => this.createClient(config, requestOptions),
        operation,
        { connectTimeout: requestOptions.timeout },
      );
    } catch (error) {
      throw this.toOperationError(
        error,
        config,
        requestOptions.timeout,
        operationName,
      );
    }
  }

  private toOperationError(
    error: unknown,
    config: McpConnectionConfig,
    timeoutMs: number,
    operation: string,
  ): unknown {
    if (error instanceof McpToolTimeoutError) return error;
    // Transport errnos (timeouts beyond the SDK's own codes, DNS, reset,
    // broken pipe) must not escape raw either: their raw span duplicates
    // are suppressed AppSignal-side (AYC-616), so the classified error is
    // the only outage signal left.
    const transport = classifyTransportError(error);
    const metadata = this.buildOperationErrorMetadata(
      error,
      config,
      timeoutMs,
      operation,
      transport?.code,
    );
    if (
      isTimeoutOrAbortError(error) ||
      transport?.failureClass === ProviderFailureClass.TIMEOUT
    ) {
      return new McpConnectionTimeoutError(
        config.serverUrl,
        timeoutMs,
        error,
        metadata,
      );
    }
    if (transport?.failureClass === ProviderFailureClass.CONNECTION) {
      return new McpConnectionFailedError(config.serverUrl, error, metadata);
    }
    return error;
  }

  private buildOperationErrorMetadata(
    error: unknown,
    config: McpConnectionConfig,
    timeoutMs: number,
    operation: string,
    transportCode?: string,
  ): Record<string, unknown> {
    const candidate =
      typeof error === 'object' && error !== null
        ? (error as { code?: unknown; name?: unknown })
        : {};
    const underlyingCode = transportCode ?? candidate.code;
    return {
      integrationId: config.connectionScope.integrationId,
      orgId: config.connectionScope.orgId,
      operation,
      serverHost: serverHost(config.serverUrl),
      timeoutMs,
      ...((typeof underlyingCode === 'string' ||
        typeof underlyingCode === 'number') && { underlyingCode }),
      ...(typeof candidate.name === 'string' && {
        underlyingName: candidate.name,
      }),
    };
  }

  /**
   * Validate connection to an MCP server.
   * Attempts to connect and list all capabilities (tools, resources, prompts).
   */
  invalidateConnections(scope: McpConnectionScope): Promise<void> {
    return this.clientPool.invalidateConnections(scope);
  }

  verifyCredentials(config: McpConnectionConfig): Promise<void> {
    return verifyMcpCredentials(() =>
      this.createClient(config, { timeout: 10_000 }),
    );
  }

  async validateConnection(
    config: McpConnectionConfig,
  ): Promise<{ valid: boolean; error?: string }> {
    try {
      await this.withClient(
        config,
        async (client) => {
          await client.listTools(undefined, this.requestOptions);
          await client.listResources(undefined, this.requestOptions);
          await client.listPrompts(undefined, this.requestOptions);
        },
        this.requestOptions,
        'validateConnection',
      );
      return { valid: true };
    } catch (error) {
      this.logger.warn(
        {
          url: config.serverUrl,
          error: error instanceof Error ? error.message : String(error),
        },
        'Connection validation failed',
      );
      return {
        valid: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  private async createClient(
    config: McpConnectionConfig,
    requestOptions: { timeout: number },
  ): Promise<Client> {
    const hasHeaders = config.headers && Object.keys(config.headers).length > 0;
    const authProvider = await this.buildOAuthProvider(config);
    const cloudHosted =
      this.configService.get<boolean>('app.isCloudHosted') ?? false;
    const useGuardedFetch = Boolean(authProvider ?? cloudHosted);
    const guardedFetch = useGuardedFetch
      ? this.requireGuardedFetch()
      : undefined;
    const transportOptions: StreamableHTTPClientTransportOptions = {
      requestInit: hasHeaders ? { headers: { ...config.headers } } : undefined,
      authProvider,
      onInsufficientScope: 'throw',
      ...(guardedFetch ? { fetch: guardedFetch.fetch } : {}),
    };
    return connectMcpClient({
      createTransport: () =>
        new StreamableHTTPClientTransport(
          new URL(config.serverUrl),
          transportOptions,
        ),
      timeout: requestOptions.timeout,
      onLegacyFallback: () =>
        this.logger.warn(
          {
            integrationId: config.connectionScope.integrationId,
            orgId: config.connectionScope.orgId,
            serverHost: serverHost(config.serverUrl),
          },
          'MCP server did not answer version negotiation; connecting with the legacy handshake',
        ),
    });
  }

  private async buildOAuthProvider(config: McpConnectionConfig) {
    if (!config.oauth) return undefined;
    if (!this.oauthProviderFactory || !this.integrations) {
      throw new Error('OAuth provider dependencies are unavailable');
    }
    const integration = await this.integrations.findById(
      config.oauth.integrationId as UUID,
    );
    if (!(integration instanceof SchemaConfiguredMcpIntegration)) {
      throw new Error('OAuth integration is unavailable');
    }
    return this.oauthProviderFactory.prepareRuntime({
      integration,
      userId: config.oauth.userId as UUID,
      orgId: config.oauth.orgId as UUID,
    });
  }

  private requireGuardedFetch(): McpOAuthFetchPort {
    if (!this.oauthFetch)
      throw new Error('Guarded fetch dependency is unavailable');
    return this.oauthFetch;
  }
}
