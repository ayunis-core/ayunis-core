/** A tool the environment's runner lists over MCP. */
export interface EnvironmentTool {
  readonly name: string;
  readonly description?: string;
  /** JSON Schema of the tool's arguments, as the runner reports it. */
  readonly inputSchema: Record<string, unknown>;
}
