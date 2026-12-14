/**
 * Configuration for connecting to an MCP server
 */
export interface McpConnectionScope {
  orgId: string;
  integrationId: string;
  userId?: string;
}

export interface McpConnectionConfig {
  /** Identity of the persisted credential snapshot used to build this request. */
  observationRevision?: string;
  /** Base URL of the MCP server (uses Streamable HTTP transport, MCP protocol 2024-11-05+) */
  serverUrl: string;
  /** Optional headers to send with every MCP request (auth + config fields) */
  headers?: Record<string, string>;
  /** Tenant and integration identity that scopes stateful MCP sessions. */
  connectionScope: McpConnectionScope;
  /** Per-user OAuth context resolved by the infrastructure adapter. */
  oauth?: {
    integrationId: string;
    userId: string;
    orgId: string;
  };
}

/**
 * Represents an MCP tool with its schema
 */
export interface McpTool {
  name: string;
  description?: string;
  inputSchema: {
    type: string;
    properties?: Record<string, unknown>;
    required?: string[];
  };
  _meta?: Record<string, unknown>;
}

/**
 * Represents an MCP resource
 */
export interface McpResource {
  uri: string;
  name: string;
  description?: string;
  mimeType?: string;
}

/**
 * Represents an MCP prompt template
 */
export interface McpPrompt {
  name: string;
  description?: string;
  arguments?: Array<{
    name: string;
    description?: string;
    required?: boolean;
  }>;
}

/**
 * Tool execution request
 */
export interface McpToolCall {
  toolName: string;
  parameters: Record<string, unknown>;
  /** Cancels the request; the call then rejects with the signal's reason. */
  signal?: AbortSignal;
}

/**
 * Tool execution result
 */
export interface McpToolResult {
  content: unknown;
  isError: boolean;
}

/** One content item of a resource read: either text or a base64 blob. */
export type McpResourceContent =
  | { uri: string; mimeType?: string; text: string }
  | { uri: string; mimeType?: string; blob: string };

export interface McpResourceReadResult {
  contents: McpResourceContent[];
}

export interface McpRequestOptions {
  timeout: number;
}

/**
 * Port interface for MCP client operations.
 * Abstracts the MCP SDK to allow testing and alternative implementations.
 *
 * Connections may be reused across operations with equivalent configuration.
 * Capability discovery uses a shorter timeout than explicit validation and
 * runtime tool/resource operations.
 */
export abstract class McpClientPort {
  /**
   * List all tools available on the MCP server
   */
  abstract listTools(
    config: McpConnectionConfig,
    options?: McpRequestOptions,
  ): Promise<McpTool[]>;

  /**
   * List all resources available on the MCP server
   */
  abstract listResources(
    config: McpConnectionConfig,
    options?: McpRequestOptions,
  ): Promise<McpResource[]>;

  /**
   * List all resource templates available on the MCP server
   */
  abstract listResourceTemplates(
    config: McpConnectionConfig,
    options?: McpRequestOptions,
  ): Promise<McpResource[]>;
  /**
   * List all prompt templates available on the MCP server
   */
  abstract listPrompts(
    config: McpConnectionConfig,
    options?: McpRequestOptions,
  ): Promise<McpPrompt[]>;

  /**
   * Execute a tool on the MCP server
   */
  abstract callTool(
    config: McpConnectionConfig,
    call: McpToolCall,
  ): Promise<McpToolResult>;

  /**
   * Read a resource from the MCP server
   * @param uri Resource URI
   * @param parameters Optional parameters for parameterized resources
   */
  abstract readResource(
    config: McpConnectionConfig,
    uri: string,
    parameters?: Record<string, unknown>,
  ): Promise<McpResourceReadResult>;

  /**
   * Get a prompt template from the MCP server
   * @param name Prompt template name
   * @param args Arguments to fill the prompt template
   */
  abstract getPrompt(
    config: McpConnectionConfig,
    name: string,
    args: Record<string, unknown>,
  ): Promise<{ messages: unknown[] }>;

  /**
   * Validate connection to an MCP server
   * Attempts to connect and list capabilities
   * @returns Object with valid flag and optional error message
   */
  abstract validateConnection(
    config: McpConnectionConfig,
  ): Promise<{ valid: boolean; error?: string }>;

  /** Verifies candidate credentials using an isolated client, without executing tools. */
  abstract verifyCredentials(config: McpConnectionConfig): Promise<void>;

  abstract invalidateConnections(scope: McpConnectionScope): Promise<void>;
}
