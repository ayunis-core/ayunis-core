# @ayunis/workspace-tools

The file and shell tools `read`, `write`, `edit` and `bash` for one working
directory, as plain tool definitions. A host wraps them as MCP tools (the
environment runner) or as agent-runtime tools. The package depends on no
Ayunis module, framework, protocol or sandbox vendor: all I/O goes through
operations the host injects.

```ts
import {
  createLocalCommandExecutor,
  createLocalFileSystem,
  createLocalOutputStore,
  createWorkspaceTools,
} from '@ayunis/workspace-tools';

const tools = createWorkspaceTools({
  workingDirectory: '/workspace',
  fileSystem: createLocalFileSystem(),
  readOnly: false, // true leaves out write and edit
  readOnlyDirectories: ['/plugins/minutes/skills'], // read may open these too
  shell: {
    // leave `shell` out to turn the shell off (no bash tool)
    executor: createLocalCommandExecutor({
      user: { uid: 1001, gid: 1001 },
      environment: { inherit: ['LANG'], set: { HOME: '/workspace' } },
    }),
    forbiddenCommands: [/\brm\s+-rf\b/],
    maxTimeoutSeconds: 300,
    outputStore: createLocalOutputStore({ directory: '/var/lib/runner/output' }),
  },
});

for (const tool of tools) {
  // tool.name, tool.description, tool.inputSchema
  const result = await tool.execute(input, { signal, onProgress });
  // result: { text, isError, errorCode? }; execute never rejects
}
```

## Tools

| Tool | Input | Behavior |
| --- | --- | --- |
| `read` | `{ path, offset?, limit? }` | Text files only. One-based `offset`, positive `limit`. Keeps the head of the file in complete lines and names the offset to continue with. Strips a BOM and CR line endings from the output. Refuses binary files and offsets past the end. |
| `write` | `{ path, content }` | Creates parent directories, creates or completely overwrites the file, reports the UTF-8 byte count. |
| `edit` | `{ path, edits: [{ oldText, newText }] }` | All replacements match the same original content exactly; each `oldText` must be non-empty and unique; overlapping or nested replacements are refused; all or nothing. Keeps a BOM, keeps untouched bytes, and gives inserted lines the line ending (LF or CRLF) of the line they land on. Returns a bounded unified diff. Refuses files that are not valid UTF-8. |
| `bash` | `{ command, timeout? }` | Runs `bash -c` in the working directory. Combines stdout and stderr in arrival order, keeps the tail of long output, and returns exit code, timeout, cancellation, start failure and a missing working directory as distinct error results. |

Every failure is an error result with an `errorCode` (for example
`path_not_allowed`, `edit_ambiguous`, `exit_nonzero`, `timeout`, `aborted`,
`command_refused`), so the model gets the message and a host can map the
outcome.

`write` and `edit` share one mutation queue per process, keyed by the
canonical file path: concurrent changes to the same file — also from
different tool sets, runs or link paths — run one after another; different
files proceed independently. When a call is aborted, it returns at once but
keeps the file locked until a write already in progress has settled.

## Operations

```ts
interface WorkspaceFileSystem {
  realpath(path): Promise<string>;
  stat(path): Promise<{ kind: 'file' | 'directory' | 'symlink' | 'other'; size: number }>; // no link following
  readFile(path): Promise<Uint8Array>;
  readStream(path): AsyncIterable<Uint8Array>;
  writeFile(path, data): Promise<void>; // must not follow a final link
  mkdir(path): Promise<void>; // recursive
}

interface CommandExecutor {
  run(request: { command; cwd; timeoutMs?; signal?; onOutput(chunk) }): Promise<
    | { kind: 'exited'; exitCode: number }
    | { kind: 'timed_out' }
    | { kind: 'aborted' }
    | { kind: 'spawn_failed'; message: string }
    | { kind: 'workspace_missing' }
  >;
}

interface OutputStore {
  readonly directory: string; // read may open it
  create(): { write(chunk): void; close(): Promise<StoredOutput> };
}
```

Operations report a missing path by rejecting with `code: 'ENOENT'` or
`'ENOTDIR'`, as Node's `fs` does. A host that runs the workspace elsewhere —
a container, a VM, a remote machine — implements these three interfaces
against it; the tools keep their path policy, budgets and queue.

The local implementations:

- `createLocalFileSystem()` — `fs` with the permissions of the current
  process; files are opened with `O_NOFOLLOW` and without blocking, and
  anything but a regular file (a FIFO, a device) is refused.
- `createLocalCommandExecutor({ shell?, user?, environment? })` — runs each
  command in its own process group and kills the whole group on timeout, on
  cancellation and when the command ends, so background processes don't
  outlive it. `user` runs commands as another uid/gid (supplementary groups
  are dropped; requires a privileged process). The environment is exactly
  `PATH` (default `DEFAULT_COMMAND_PATH`), the variables named in
  `environment.inherit`, and `environment.set` — nothing else of the host
  process is passed on.
- `createLocalOutputStore({ directory, maxBytes?, keepFiles? })` — writes
  the full output of a truncated command to `directory` (mode 0600, at most
  64 MiB per command, the 20 most recently completed outputs kept;
  outputs still being written are never deleted) and tells the model its path,
  which `read` can open.

## Trust model

- **File paths.** Relative paths resolve against the working directory.
  Every path must lie inside the working directory both lexically and after
  resolving symbolic links; for a file that doesn't exist yet, its nearest
  existing ancestor is resolved and a dangling link in the way is refused.
  `read` may additionally open the configured read-only directories and the
  output store's directory; `write` and `edit` never can. All I/O uses the
  canonical path that was checked.
- **This is not a sandbox.** The path policy keeps the file tools in their
  directories. It does not confine `bash`: a command can do whatever its OS
  user can do — read any file that user may read, change files in a
  "read-only" tool set, open network connections. Real isolation belongs to
  the executor: a separate command user without access to the host's
  secrets, containers, mounts, network policy. `readOnly` only removes
  `write` and `edit`; to prevent changes through the shell as well, turn the
  shell off or make the executor's filesystem read-only.
- **Local implementations** run with the permissions of their process, or of
  the configured command user for commands. The tools check paths before the
  I/O; a process that changes links between the check and the I/O (for
  example a concurrent command) can still race them, which `O_NOFOLLOW` and a
  re-check before writing narrow but don't close. A host whose commands run
  as a separate user should perform the file operations as that user as
  well, so that a race reaches nothing commands couldn't reach anyway.
- **Command patterns** (`allowedCommands`, `forbiddenCommands`) are checked
  against the command text before it runs, to prevent mistakes. They are not
  a security boundary: a shell has many ways to express the same command.
- **Environment.** Commands never inherit the host process's environment
  implicitly. Pass on only what commands need; anything passed is readable
  by the model.
- **Timeouts.** `maxTimeoutSeconds` caps every command, also when the model
  sets no timeout.

## Output limits

`read` shows at most 2,000 lines or 50 KiB (head), `bash` at most the last
2,000 lines or 50 KiB (tail), both configurable with `outputLimits`. Results
never exceed `maxResultLength` (default 200,000 characters, the agent
runtime's `MAX_TOOL_RESULT_LENGTH`); the limits must leave 4,000 characters
of it for the continuation and status notes, so the runtime never cuts a
note off. Truncation respects UTF-8 character boundaries, and streams are
decoded across chunk boundaries. Memory stays bounded for any file size or
command output: `read` stores only the lines it can show, `bash` keeps a
rolling tail and passes the full stream to the output store once it no
longer fits.

## Differences from Pi

Behavior and design follow the `read`, `write`, `edit` and `bash` tools of
the MIT-licensed [`pi-coding-agent`](https://github.com/earendil-works/pi)
(operation interfaces, per-file mutation queue, head/tail truncation,
process-tree cleanup). The code is a reimplementation; nothing is copied.
Intentional differences in v1:

- Text files only: tool results are strings, so images can't be returned.
- No TUI rendering or details, no Pi session environment variables, no
  background or interactive shell.
- No unrestricted host paths and no inherited host environment.
- `edit` matches exactly; there is no fuzzy fallback (quotes, dashes,
  trailing whitespace). Only CRLF and LF are treated as equal.
- Full command output goes to a host-chosen store readable through `read`,
  never to an arbitrary temporary file.
- No container or VM provisioning; hosts inject an executor.
- No `grep`, `find` or `ls` tools; `bash` provides those commands.
