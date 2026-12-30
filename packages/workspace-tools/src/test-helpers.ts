import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { afterEach } from 'vitest';

import type { WorkspaceTool, WorkspaceToolName } from './contracts';
import type { WorkspaceToolsOptions } from './create-workspace-tools';
import { createWorkspaceTools } from './create-workspace-tools';
import { createLocalFileSystem } from './local/local-file-system';

const created: string[] = [];

afterEach(async () => {
  await Promise.all(
    created
      .splice(0)
      .map((dir) => fs.rm(dir, { recursive: true, force: true })),
  );
});

/** A fresh canonical temporary directory, removed after the test. */
export async function tempDir(): Promise<string> {
  const dir = await fs.realpath(
    await fs.mkdtemp(path.join(os.tmpdir(), 'workspace-tools-')),
  );
  created.push(dir);
  return dir;
}

export type ToolSet = Record<WorkspaceToolName, WorkspaceTool>;

export function toolSet(
  options: Partial<WorkspaceToolsOptions> & { workingDirectory: string },
): ToolSet {
  const tools = createWorkspaceTools({
    fileSystem: createLocalFileSystem(),
    ...options,
  });
  return Object.fromEntries(tools.map((tool) => [tool.name, tool])) as ToolSet;
}

export interface Deferred<T = void> {
  readonly promise: Promise<T>;
  resolve(value: T): void;
}

export function deferred<T = void>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

export async function readText(file: string): Promise<string> {
  return fs.readFile(file, 'utf-8');
}
