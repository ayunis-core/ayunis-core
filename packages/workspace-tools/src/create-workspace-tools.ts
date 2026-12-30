import path from 'node:path';

import type {
  WorkspaceTool,
  WorkspaceToolContext,
  WorkspaceToolResult,
} from './contracts';
import type { OutputLimits } from './limits';
import {
  clampResult,
  DEFAULT_MAX_RESULT_LENGTH,
  DEFAULT_OUTPUT_LIMITS,
  validateLimits,
} from './limits';
import { sharedFileMutationQueue } from './mutation-queue';
import type {
  CommandExecutor,
  OutputStore,
  WorkspaceFileSystem,
} from './operations';
import { WorkspacePathResolver } from './path-policy';
import { ABORTED_RESULT, failure, ToolFailure } from './tool-failure';
import {
  bashDescription,
  bashInputSchema,
  createBashHandler,
} from './tools/bash';
import { compilePatterns } from './tools/command-policy';
import {
  createEditHandler,
  EDIT_DESCRIPTION,
  editInputSchema,
} from './tools/edit';
import {
  createReadHandler,
  readDescription,
  readInputSchema,
} from './tools/read';
import type {
  ShellEnvironment,
  ToolEnvironment,
  ToolHandler,
} from './tools/tool-environment';
import {
  createWriteHandler,
  WRITE_DESCRIPTION,
  writeInputSchema,
} from './tools/write';

export interface ShellOptions {
  readonly executor: CommandExecutor;
  /** When set, a command must match at least one pattern. */
  readonly allowedCommands?: readonly RegExp[];
  /** A command matching any pattern is refused before it runs. */
  readonly forbiddenCommands?: readonly RegExp[];
  /** Hard limit, applied also when the model sets no timeout. */
  readonly maxTimeoutSeconds?: number;
  /** Keeps output beyond the visible budget; its directory becomes readable. */
  readonly outputStore?: OutputStore;
}

export interface WorkspaceToolsOptions {
  /** Absolute path. All file tools and commands are confined to it. */
  readonly workingDirectory: string;
  readonly fileSystem: WorkspaceFileSystem;
  /** Leaves out `write` and `edit`. */
  readonly readOnly?: boolean;
  /** Absolute paths `read` may open in addition to the working directory. */
  readonly readOnlyDirectories?: readonly string[];
  /** Adds `bash`. Without it, the shell is off. */
  readonly shell?: ShellOptions;
  readonly outputLimits?: OutputLimits;
  /**
   * The host's limit on the length of a tool result. Defaults to the agent
   * runtime's limit; output limits must leave room for the tools' notes.
   */
  readonly maxResultLength?: number;
}

/**
 * Returns `read`, plus `write` and `edit` unless read-only, plus `bash` when
 * a shell is configured.
 */
export function createWorkspaceTools(
  options: WorkspaceToolsOptions,
): WorkspaceTool[] {
  const limits = options.outputLimits ?? DEFAULT_OUTPUT_LIMITS;
  const maxResultLength = options.maxResultLength ?? DEFAULT_MAX_RESULT_LENGTH;
  validateLimits(limits, maxResultLength);
  const readOnlyDirectories = readableDirectories(options);
  const env: ToolEnvironment = {
    fs: options.fileSystem,
    resolver: new WorkspacePathResolver(
      options.fileSystem,
      requireAbsolute(options.workingDirectory, 'workingDirectory'),
      readOnlyDirectories,
    ),
    limits,
    mutationQueue: sharedFileMutationQueue,
  };
  return toolSpecs(env, options, readOnlyDirectories).map((spec) => ({
    name: spec.name,
    description: spec.description,
    inputSchema: spec.inputSchema,
    execute: (input, context) =>
      execute(spec.handler, input, context ?? {}, maxResultLength),
  }));
}

interface ToolSpec {
  readonly name: WorkspaceTool['name'];
  readonly description: string;
  readonly inputSchema: WorkspaceTool['inputSchema'];
  readonly handler: ToolHandler;
}

function toolSpecs(
  env: ToolEnvironment,
  options: WorkspaceToolsOptions,
  readOnlyDirectories: readonly string[],
): ToolSpec[] {
  const specs: ToolSpec[] = [
    {
      name: 'read',
      description: readDescription(env.limits, readOnlyDirectories),
      inputSchema: readInputSchema,
      handler: createReadHandler(env),
    },
  ];
  if (options.readOnly !== true) {
    specs.push(
      {
        name: 'write',
        description: WRITE_DESCRIPTION,
        inputSchema: writeInputSchema,
        handler: createWriteHandler(env),
      },
      {
        name: 'edit',
        description: EDIT_DESCRIPTION,
        inputSchema: editInputSchema,
        handler: createEditHandler(env),
      },
    );
  }
  if (options.shell !== undefined) {
    const shell = shellEnvironment(options.shell);
    specs.push({
      name: 'bash',
      description: bashDescription(env.limits, shell),
      inputSchema: bashInputSchema,
      handler: createBashHandler(env, shell),
    });
  }
  return specs;
}

function readableDirectories(options: WorkspaceToolsOptions): string[] {
  const directories = (options.readOnlyDirectories ?? []).map((dir) =>
    requireAbsolute(dir, 'readOnlyDirectories'),
  );
  const store = options.shell?.outputStore;
  if (store !== undefined) {
    directories.push(requireAbsolute(store.directory, 'outputStore.directory'));
  }
  return directories;
}

function shellEnvironment(shell: ShellOptions): ShellEnvironment {
  const max = shell.maxTimeoutSeconds;
  if (max !== undefined && !(Number.isFinite(max) && max > 0)) {
    throw new Error(`maxTimeoutSeconds must be a positive number, got ${max}.`);
  }
  return {
    executor: shell.executor,
    allowedCommands: compilePatterns(shell.allowedCommands ?? []),
    forbiddenCommands: compilePatterns(shell.forbiddenCommands ?? []),
    maxTimeoutSeconds: max,
    outputStore: shell.outputStore,
  };
}

function requireAbsolute(dir: string, name: string): string {
  if (!path.isAbsolute(dir)) {
    throw new Error(`${name} must be an absolute path, got ${dir}.`);
  }
  return path.resolve(dir);
}

async function execute(
  handler: ToolHandler,
  input: unknown,
  context: WorkspaceToolContext,
  maxResultLength: number,
): Promise<WorkspaceToolResult> {
  if (context.signal?.aborted) return ABORTED_RESULT;
  let result: WorkspaceToolResult;
  try {
    result = await handler(input, context);
  } catch (error) {
    result = toFailure(error);
  }
  return { ...result, text: clampResult(result.text, maxResultLength) };
}

function toFailure(error: unknown): WorkspaceToolResult {
  if (error instanceof ToolFailure) return failure(error.code, error.message);
  const message = error instanceof Error ? error.message : String(error);
  return failure('io_error', `The operation failed: ${message}`);
}
