import { type ChildProcess, spawn } from 'node:child_process';
import path from 'node:path';

import {
  createLocalFileSystem,
  type FileStat,
  type WorkspaceFileSystem,
} from '@ayunis/workspace-tools';

import { describeError } from '@/log';
import { isWithin } from '@/paths';
import {
  FILE_HELPER_ARGUMENT,
  type FileHelperRequest,
  type FileHelperResponse,
} from './protocol';

/** How to start the runner's entry point in a new process. */
export interface RunnerEntry {
  readonly command: string;
  readonly args: readonly string[];
  readonly cwd?: string;
}

export interface RunnerFileSystem extends WorkspaceFileSystem {
  close(): Promise<void>;
}

export interface CommandUserFileSystemOptions {
  readonly entry: RunnerEntry;
  readonly user: { readonly uid: number; readonly gid: number };
  /**
   * Directories the command user can neither change nor read, such as the
   * command output in the state directory. Paths inside them are handled by
   * the runner itself: commands can't plant links there.
   */
  readonly runnerDirectories: readonly string[];
}

/**
 * File operations with the command user's permissions, for while the shell
 * is on. The tools check a path before they open it; a command running at
 * the same time can swap a directory on that path for a link in between.
 * Performed as the command user, such an operation reaches nothing a
 * command couldn't reach itself, and never the runner's credential.
 */
export function createCommandUserFileSystem(
  options: CommandUserFileSystemOptions,
): RunnerFileSystem {
  const helper = new FileHelperClient(options.entry, options.user);
  const asCommandUser = helperFileSystem(helper);
  const asRunner = createLocalFileSystem();
  const runnerDirectories = options.runnerDirectories.map((directory) =>
    path.resolve(directory),
  );
  const pick = (target: string) =>
    runnerDirectories.some((directory) =>
      isWithin(directory, path.resolve(target)),
    )
      ? asRunner
      : asCommandUser;
  return {
    realpath: (target) => pick(target).realpath(target),
    stat: (target) => pick(target).stat(target),
    readFile: (target) => pick(target).readFile(target),
    readStream: (target) => pick(target).readStream(target),
    writeFile: (target, data) => pick(target).writeFile(target, data),
    mkdir: (target) => pick(target).mkdir(target),
    close: () => helper.close(),
  };
}

type WithoutId<T> = T extends unknown ? Omit<T, 'id'> : never;
type Request = WithoutId<FileHelperRequest>;

function helperFileSystem(helper: FileHelperClient): WorkspaceFileSystem {
  return {
    realpath: async (target) =>
      (await helper.request({ op: 'realpath', path: target })) as string,
    stat: async (target) =>
      (await helper.request({ op: 'stat', path: target })) as FileStat,
    readFile: async (target) =>
      (await helper.request({ op: 'readFile', path: target })) as Uint8Array,
    readStream: (target) => readStream(helper, target),
    writeFile: async (target, data) => {
      await helper.request({ op: 'writeFile', path: target, data });
    },
    mkdir: async (target) => {
      await helper.request({ op: 'mkdir', path: target });
    },
  };
}

async function* readStream(
  helper: FileHelperClient,
  target: string,
): AsyncGenerator<Uint8Array> {
  const stream = (await helper.request({
    op: 'openStream',
    path: target,
  })) as number;
  let open = true;
  try {
    for (;;) {
      const chunk = (await helper.request({
        op: 'nextChunk',
        stream,
      })) as Uint8Array | null;
      if (chunk === null) {
        open = false;
        return;
      }
      yield chunk;
    }
  } finally {
    if (open) {
      await helper
        .request({ op: 'closeStream', stream })
        .catch(() => undefined);
    }
  }
}

interface Pending {
  readonly resolve: (value: unknown) => void;
  readonly reject: (error: Error) => void;
}

/**
 * Starts the helper on first use and again after it stopped; requests that
 * were waiting on a stopped helper fail.
 */
class FileHelperClient {
  private child: ChildProcess | undefined;
  private readonly pending = new Map<number, Pending>();
  private nextId = 0;

  constructor(
    private readonly entry: RunnerEntry,
    private readonly user: { readonly uid: number; readonly gid: number },
  ) {}

  request(request: Request): Promise<unknown> {
    const child = this.running();
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      child.send({ ...request, id }, (error) => {
        if (error) this.settle(id, (pending) => pending.reject(error));
      });
    });
  }

  async close(): Promise<void> {
    const child = this.child;
    this.child = undefined;
    this.failAll('The file helper was stopped.');
    if (child === undefined) return;
    await new Promise<void>((resolve) => {
      child.once('exit', () => resolve());
      // False when it has exited already.
      if (!child.kill()) resolve();
    });
  }

  private running(): ChildProcess {
    if (this.child !== undefined) return this.child;
    const child = spawn(
      this.entry.command,
      [
        ...this.entry.args,
        FILE_HELPER_ARGUMENT,
        String(this.user.uid),
        String(this.user.gid),
      ],
      {
        cwd: this.entry.cwd,
        env: {},
        stdio: ['ignore', 'ignore', 'inherit', 'ipc'],
        serialization: 'advanced',
      },
    );
    const stopped = (reason: string) => {
      if (this.child !== child) return;
      this.child = undefined;
      this.failAll(`The file helper stopped: ${reason}`);
    };
    child.on('message', (message: FileHelperResponse) => this.receive(message));
    child.once('error', (error) => stopped(describeError(error)));
    child.once('exit', (code, signal) =>
      stopped(`it exited with ${signal ?? code}.`),
    );
    this.child = child;
    return child;
  }

  private receive(response: FileHelperResponse): void {
    this.settle(response.id, (pending) => {
      if (response.ok) {
        pending.resolve(response.value);
      } else {
        pending.reject(
          Object.assign(
            new Error(response.error.message),
            response.error.code === undefined
              ? {}
              : { code: response.error.code },
          ),
        );
      }
    });
  }

  private settle(id: number, action: (pending: Pending) => void): void {
    const pending = this.pending.get(id);
    if (pending === undefined) return;
    this.pending.delete(id);
    action(pending);
  }

  private failAll(reason: string): void {
    for (const [id, pending] of this.pending) {
      this.pending.delete(id);
      pending.reject(new Error(reason));
    }
  }
}
