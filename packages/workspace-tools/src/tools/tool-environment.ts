import type { WorkspaceToolContext, WorkspaceToolResult } from '../contracts';
import type { OutputLimits } from '../limits';
import type { FileMutationQueue } from '../mutation-queue';
import type {
  CommandExecutor,
  OutputStore,
  WorkspaceFileSystem,
} from '../operations';
import type { WorkspacePathResolver } from '../path-policy';

export interface ToolEnvironment {
  readonly fs: WorkspaceFileSystem;
  readonly resolver: WorkspacePathResolver;
  readonly limits: OutputLimits;
  readonly mutationQueue: FileMutationQueue;
}

export interface ShellEnvironment {
  readonly executor: CommandExecutor;
  readonly allowedCommands: readonly RegExp[];
  readonly forbiddenCommands: readonly RegExp[];
  readonly maxTimeoutSeconds?: number;
  readonly outputStore?: OutputStore;
}

export type ToolHandler = (
  input: unknown,
  context: WorkspaceToolContext,
) => Promise<WorkspaceToolResult>;
