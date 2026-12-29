/**
 * Operations the tools perform through. The tools apply the path policy and
 * output budgets; the operations decide where and as whom the I/O happens.
 *
 * Paths handed to the operations are absolute. Operations signal a missing
 * path by rejecting with an error whose `code` is `ENOENT` or `ENOTDIR`, as
 * Node's `fs` does.
 */

export type FileKind = 'file' | 'directory' | 'symlink' | 'other';

export interface FileStat {
  readonly kind: FileKind;
  readonly size: number;
}

export interface WorkspaceFileSystem {
  /** Resolves every symbolic link of an existing path. */
  realpath(path: string): Promise<string>;
  /** Describes the entry itself; a symbolic link is not followed. */
  stat(path: string): Promise<FileStat>;
  readFile(path: string): Promise<Uint8Array>;
  readStream(path: string): AsyncIterable<Uint8Array>;
  /**
   * Creates the file or replaces its content. Must not follow a symbolic
   * link in place of the file itself.
   */
  writeFile(path: string, data: Uint8Array): Promise<void>;
  /** Creates the directory and any missing parents. */
  mkdir(path: string): Promise<void>;
}

export interface CommandRequest {
  readonly command: string;
  /** Canonical working directory. */
  readonly cwd: string;
  /** Hard limit; the executor terminates the complete process tree. */
  readonly timeoutMs?: number;
  /** Aborting terminates the complete process tree. */
  readonly signal?: AbortSignal;
  /** Raw stdout and stderr chunks in arrival order. */
  readonly onOutput: (chunk: Uint8Array) => void;
}

export type CommandOutcome =
  | { readonly kind: 'exited'; readonly exitCode: number }
  | { readonly kind: 'timed_out' }
  | { readonly kind: 'aborted' }
  | { readonly kind: 'spawn_failed'; readonly message: string }
  | { readonly kind: 'workspace_missing' };

/**
 * Runs a command in the working directory. The executor owns process,
 * filesystem and network isolation, and the command's environment: commands
 * must not inherit the executor's own environment implicitly.
 */
export interface CommandExecutor {
  run(request: CommandRequest): Promise<CommandOutcome>;
}

export type StoredOutput =
  | {
      readonly kind: 'saved';
      /** Absolute path the `read` tool can open. */
      readonly path: string;
      /** Set when the store stopped writing at its own size limit. */
      readonly cappedAtBytes?: number;
    }
  | { readonly kind: 'failed'; readonly message: string };

export interface OutputSink {
  write(chunk: Uint8Array): void;
  /** Never rejects; a failure is reported as `failed`. */
  close(): Promise<StoredOutput>;
}

/**
 * Keeps command output beyond the model-visible budget. Files are stored in
 * `directory`, which the `read` tool may open in addition to the working
 * directory.
 */
export interface OutputStore {
  readonly directory: string;
  create(): OutputSink;
}

export function isNotFoundError(error: unknown): boolean {
  const code = errorCode(error);
  return code === 'ENOENT' || code === 'ENOTDIR';
}

export function errorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('code' in error)) {
    return undefined;
  }
  return typeof error.code === 'string' ? error.code : undefined;
}
