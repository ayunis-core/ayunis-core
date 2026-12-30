import {
  createLocalFileSystem,
  type WorkspaceFileSystem,
} from '@ayunis/workspace-tools';

import { describeError } from '@/log';
import type {
  FileHelperError,
  FileHelperRequest,
  FileHelperResponse,
} from './protocol';

interface CommandUser {
  readonly uid: number;
  readonly gid: number;
}

/**
 * The file helper: performs the file tools' operations for the runner, sent
 * over the IPC channel, as the command user. It switches its effective user
 * and group (no supplementary groups) before serving anything, so the kernel
 * checks every path and open against the command user's permissions. Its
 * real user stays the runner's, so commands can't signal or trace it.
 */
export function runFileHelper(args: readonly string[]): void {
  try {
    becomeUser(parseUser(args));
  } catch (error) {
    process.stderr.write(`File helper: ${describeError(error)}\n`);
    process.exit(1);
  }
  // Like the runner: files stay changeable for the shared workspace group.
  // eslint-disable-next-line sonarjs/file-permissions
  process.umask(0o002);
  const server = new FileHelperServer(createLocalFileSystem());
  process.on('message', (message: FileHelperRequest) => {
    void server.handle(message).then((response) => process.send?.(response));
  });
  process.once('disconnect', () => process.exit(0));
}

function parseUser(args: readonly string[]): CommandUser {
  const [uid, gid] = args.map(Number);
  if (args.length !== 2 || !Number.isInteger(uid) || !Number.isInteger(gid)) {
    throw new Error(`expected a uid and a gid, got "${args.join(' ')}".`);
  }
  return { uid, gid };
}

function becomeUser(user: CommandUser): void {
  if (isUser(user)) return;
  if (!process.setgroups || !process.setegid || !process.seteuid) {
    throw new Error("this platform can't switch users.");
  }
  process.setgroups([]);
  process.setegid(user.gid);
  process.seteuid(user.uid);
  const groups = process.getgroups?.() ?? [];
  if (!isUser(user) || groups.some((group) => group !== user.gid)) {
    throw new Error(`can't switch to user ${user.uid} and group ${user.gid}.`);
  }
}

function isUser({ uid, gid }: CommandUser): boolean {
  return process.geteuid?.() === uid && process.getegid?.() === gid;
}

class FileHelperServer {
  private readonly streams = new Map<number, AsyncIterator<Uint8Array>>();
  private nextStream = 0;

  constructor(private readonly fileSystem: WorkspaceFileSystem) {}

  async handle(request: FileHelperRequest): Promise<FileHelperResponse> {
    try {
      return { id: request.id, ok: true, value: await this.perform(request) };
    } catch (error) {
      return { id: request.id, ok: false, error: helperError(error) };
    }
  }

  private perform(request: FileHelperRequest): Promise<unknown> {
    switch (request.op) {
      case 'realpath':
        return this.fileSystem.realpath(request.path);
      case 'stat':
        return this.fileSystem.stat(request.path);
      case 'readFile':
        return this.fileSystem.readFile(request.path);
      case 'mkdir':
        return this.fileSystem.mkdir(request.path);
      case 'writeFile':
        return this.fileSystem.writeFile(request.path, request.data);
      case 'openStream':
        return Promise.resolve(this.openStream(request.path));
      case 'nextChunk':
        return this.nextChunk(request.stream);
      case 'closeStream':
        return this.closeStream(request.stream);
    }
  }

  private openStream(path: string): number {
    const stream = this.nextStream++;
    const chunks = this.fileSystem.readStream(path)[Symbol.asyncIterator]();
    this.streams.set(stream, chunks);
    return stream;
  }

  private async nextChunk(stream: number): Promise<Uint8Array | null> {
    const chunks = this.streams.get(stream);
    if (chunks === undefined) throw new Error(`No open stream ${stream}.`);
    try {
      const next = await chunks.next();
      if (!next.done) return next.value;
    } catch (error) {
      this.streams.delete(stream);
      throw error;
    }
    this.streams.delete(stream);
    return null;
  }

  private async closeStream(stream: number): Promise<void> {
    const chunks = this.streams.get(stream);
    this.streams.delete(stream);
    await chunks?.return?.();
  }
}

function helperError(error: unknown): FileHelperError {
  const code =
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string'
      ? error.code
      : undefined;
  return {
    message: describeError(error),
    ...(code === undefined ? {} : { code }),
  };
}
