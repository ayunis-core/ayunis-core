import { type ChildProcess, spawn } from 'node:child_process';

import {
  type JSONRPCMessage,
  ReadBuffer,
  serializeMessage,
  type Transport,
} from '@modelcontextprotocol/client';

import type { StdioLaunch } from './stdio-launch';

const STOP_GRACE_MS = 2000;
const MAX_LOG_LINE = 1000;

export interface StdioTransportOptions {
  readonly launch: StdioLaunch;
  /** Runs the server as this OS user; undefined keeps the runner's. */
  readonly user: { readonly uid: number; readonly gid: number } | undefined;
  /** Receives the server's stderr, line by line. */
  readonly onStderrLine: (line: string) => void;
}

/**
 * MCP over a server process's stdin and stdout, like the SDK's stdio client
 * transport, but started as another user and in its own process group, so
 * stopping it also stops whatever it started.
 */
export class StdioProcessTransport implements Transport {
  onclose?: () => void;
  onerror?: (error: Error) => void;
  onmessage?: (message: JSONRPCMessage) => void;

  private child: ChildProcess | undefined;
  private exited: Promise<void> = Promise.resolve();
  private readonly buffer = new ReadBuffer();
  private stderrRest = '';

  constructor(private readonly options: StdioTransportOptions) {}

  start(): Promise<void> {
    const { launch, user } = this.options;
    return new Promise((resolve, reject) => {
      const child = spawn(launch.command, [...launch.args], {
        cwd: launch.cwd,
        env: launch.env,
        uid: user?.uid,
        gid: user?.gid,
        detached: true,
        stdio: ['pipe', 'pipe', 'pipe'],
      });
      this.child = child;
      this.exited = new Promise((done) =>
        child.once('exit', () => {
          // Processes the server left behind could keep its pipes open.
          signalGroup(child, 'SIGKILL');
          done();
        }),
      );
      child.once('spawn', () => resolve());
      child.once('error', (error) => {
        reject(error);
        this.onerror?.(error);
      });
      child.once('close', () => this.handleClose());
      child.stdin.on('error', (error) => this.onerror?.(error));
      child.stdout.on('data', (chunk: Buffer) => this.receive(chunk));
      child.stderr.on('data', (chunk: Buffer) => this.receiveStderr(chunk));
    });
  }

  send(message: JSONRPCMessage): Promise<void> {
    const stdin = this.child?.stdin;
    if (!stdin?.writable) {
      return Promise.reject(new Error('The MCP server is not running.'));
    }
    return new Promise((resolve, reject) => {
      stdin.write(serializeMessage(message), (error) =>
        error ? reject(error) : resolve(),
      );
    });
  }

  async close(): Promise<void> {
    const child = this.child;
    if (child?.pid === undefined || child.exitCode !== null) {
      this.handleClose();
      return;
    }
    child.stdin?.end();
    if (!(await settlesWithin(this.exited, STOP_GRACE_MS))) {
      signalGroup(child, 'SIGTERM');
      if (!(await settlesWithin(this.exited, STOP_GRACE_MS))) {
        signalGroup(child, 'SIGKILL');
      }
    }
    await this.exited;
  }

  private receive(chunk: Buffer): void {
    try {
      this.buffer.append(chunk);
    } catch (error) {
      // A message beyond the buffer limit: the server is unusable.
      this.onerror?.(asError(error));
      void this.close();
      return;
    }
    for (;;) {
      let message: JSONRPCMessage | null;
      try {
        message = this.buffer.readMessage();
      } catch (error) {
        this.onerror?.(asError(error));
        continue;
      }
      if (message === null) return;
      this.onmessage?.(message);
    }
  }

  private receiveStderr(chunk: Buffer): void {
    const lines = (this.stderrRest + chunk.toString('utf8')).split('\n');
    this.stderrRest = (lines.pop() ?? '').slice(0, MAX_LOG_LINE);
    for (const line of lines) {
      if (line.trim() !== '')
        this.options.onStderrLine(line.slice(0, MAX_LOG_LINE));
    }
  }

  private handleClose(): void {
    const child = this.child;
    if (child === undefined) return;
    this.child = undefined;
    this.buffer.clear();
    this.onclose?.();
  }
}

function asError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

function signalGroup(child: ChildProcess, signal: NodeJS.Signals): void {
  if (child.pid === undefined) return;
  try {
    process.kill(-child.pid, signal);
  } catch {
    // The group is already gone.
  }
}

async function settlesWithin(
  promise: Promise<void>,
  ms: number,
): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<false>((resolve) => {
    timer = setTimeout(() => resolve(false), ms);
  });
  const settled = await Promise.race([promise.then(() => true), timeout]);
  clearTimeout(timer);
  return settled;
}
