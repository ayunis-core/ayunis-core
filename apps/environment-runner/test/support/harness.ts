import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import {
  type CommandExecutor,
  createLocalCommandExecutor,
  type WorkspaceTool,
} from '@ayunis/workspace-tools';
import { afterEach } from 'vitest';

import type { RunnerConfig, ShellConfig } from '@/config/runner-config';
import { runConnection } from '@/connection/connection';
import { createCoreApi } from '@/connection/core-api';
import { loadConfiguredPlugins, startEnvironment } from '@/environment';
import { CredentialStore } from '@/connection/credential-store';
import { createLogger } from '@/log';
import { createToolServer, unavailableToolReasons } from '@/mcp/tool-server';
import { preparePrivateDirectory } from '@/security/private-directory';
import {
  commandOutputDirectory,
  createRunnerFileSystem,
  createRunnerTools,
} from '@/workspace/runner-tools';
import type { FakeCore } from './fake-core';

const APP_DIRECTORY = path.resolve(import.meta.dirname, '..', '..');

/** Starts the runner's source entry point, as the file helper in tests. */
export const TEST_RUNNER_ENTRY = {
  command: process.execPath,
  args: ['--import', 'tsx', path.join(APP_DIRECTORY, 'src', 'main.ts')],
  cwd: APP_DIRECTORY,
};

const FAST_BACKOFF = {
  initialDelayMs: 5,
  maxDelayMs: 20,
  multiplier: 2,
  jitter: 0,
};

const cleanups: (() => Promise<void>)[] = [];

afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

export function onCleanup(cleanup: () => Promise<void>): void {
  cleanups.push(cleanup);
}

/** A fresh canonical temporary directory, removed after the test. */
export async function tempDir(mode = 0o700): Promise<string> {
  const dir = await fs.realpath(
    await fs.mkdtemp(path.join(os.tmpdir(), 'environment-runner-')),
  );
  await fs.chmod(dir, mode);
  onCleanup(() => fs.rm(dir, { recursive: true, force: true }));
  return dir;
}

export function testConfig(
  overrides: Partial<RunnerConfig> & {
    workingDirectory: string;
    stateDirectory: string;
  },
): RunnerConfig {
  return {
    apiUrl: 'http://127.0.0.1:1/api',
    setupToken: undefined,
    proxy: {
      httpProxy: '',
      httpsProxy: '',
      noProxy: '',
      extraCaCertificates: undefined,
    },
    files: 'read-only',
    shell: undefined,
    plugins: [],
    pluginUser: undefined,
    ...overrides,
  };
}

export function shellConfig(overrides: Partial<ShellConfig> = {}): ShellConfig {
  return {
    allowedCommands: [],
    forbiddenCommands: [],
    maxTimeoutSeconds: 60,
    // Switching users needs privileges; the image test covers it.
    commandUser: { uid: process.getuid?.() ?? 0, gid: process.getgid?.() ?? 0 },
    environment: { inherit: [], set: {} },
    ...overrides,
  };
}

/** The runner's built-in tools, with the file helper when the shell is on. */
export async function createTestTools(
  config: RunnerConfig,
  executor: CommandExecutor | undefined,
): Promise<WorkspaceTool[]> {
  await prepareCommandOutput(config);
  const fileSystem = await createRunnerFileSystem(config, TEST_RUNNER_ENTRY);
  onCleanup(() => fileSystem.close());
  return createRunnerTools(config, executor, fileSystem);
}

async function prepareCommandOutput(config: RunnerConfig): Promise<void> {
  if (config.shell) {
    await preparePrivateDirectory(
      commandOutputDirectory(config.stateDirectory),
      'command output directory',
    );
  }
}

export interface RunningConnection {
  readonly done: Promise<void>;
  readonly logs: string[];
  stop(): Promise<void>;
}

/**
 * The runner's connection and tool server against a fake Core. Commands run
 * as the test's own user: switching users needs root and is covered by the
 * image test.
 */
export async function connect(
  core: FakeCore,
  config: RunnerConfig,
): Promise<RunningConnection> {
  const logs: string[] = [];
  const logger = createLogger((line) => logs.push(line));
  const executor = config.shell && createLocalCommandExecutor();
  await prepareCommandOutput(config);
  const environment = await startEnvironment(
    config,
    executor,
    await loadConfiguredPlugins(config),
    logger,
    TEST_RUNNER_ENTRY,
  );
  onCleanup(() => environment.close());
  const api = createCoreApi({
    apiUrl: core.apiUrl,
    proxy: config.proxy,
    userAgent: 'test',
  });
  const controller = new AbortController();
  const done = runConnection({
    api,
    store: new CredentialStore(config.stateDirectory),
    setupToken: config.setupToken,
    manifest: environment.manifest,
    runnerVersion: 'test',
    createServer: () =>
      createToolServer({
        tools: environment.tools,
        pluginTools: environment.pluginTools,
        unavailable: unavailableToolReasons(config),
        version: 'test',
      }),
    logger,
    signal: controller.signal,
    backoff: FAST_BACKOFF,
  }).finally(() => api.close());
  const stop = async () => {
    controller.abort();
    await done.catch(() => undefined);
  };
  onCleanup(stop);
  return { done, logs, stop };
}
