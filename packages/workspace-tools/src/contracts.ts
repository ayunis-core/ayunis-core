export type WorkspaceToolName = 'read' | 'write' | 'edit' | 'bash';

export type JsonSchemaObject = Readonly<Record<string, unknown>>;

export interface WorkspaceToolProgress {
  /** Time since the command started. Increases with every update. */
  readonly elapsedMs: number;
  /** Command output received so far, stdout and stderr together. */
  readonly outputBytes: number;
}

export interface WorkspaceToolContext {
  readonly signal?: AbortSignal;
  /**
   * Called periodically while a command runs, also when it prints nothing,
   * so a host can tell a long-running command from a lost connection.
   */
  readonly onProgress?: (progress: WorkspaceToolProgress) => void;
}

export type WorkspaceToolErrorCode =
  | 'invalid_input'
  | 'path_not_allowed'
  | 'not_found'
  | 'not_a_file'
  | 'binary_file'
  | 'invalid_utf8'
  | 'offset_out_of_range'
  | 'edit_no_match'
  | 'edit_ambiguous'
  | 'edit_overlap'
  | 'edit_no_change'
  | 'command_refused'
  | 'exit_nonzero'
  | 'timeout'
  | 'aborted'
  | 'spawn_failed'
  | 'workspace_missing'
  | 'io_error';

export interface WorkspaceToolResult {
  /** Model-facing text, already within the configured result budget. */
  readonly text: string;
  readonly isError: boolean;
  readonly errorCode?: WorkspaceToolErrorCode;
}

/**
 * A plain tool definition. A host wraps it as an MCP tool, an agent-runtime
 * tool, or anything else that takes a name, a description, a JSON schema and
 * an execute function. `execute` never rejects: every failure, including
 * cancellation, is an error result.
 */
export interface WorkspaceTool {
  readonly name: WorkspaceToolName;
  readonly description: string;
  readonly inputSchema: JsonSchemaObject;
  execute(
    input: unknown,
    context?: WorkspaceToolContext,
  ): Promise<WorkspaceToolResult>;
}
