import { loadRunnerConfig, type RunnerConfig } from './config/runner-config';
import { runConnection } from './connection/connection';
import { createCoreApi } from './connection/core-api';
import { CredentialStore } from './connection/credential-store';
import type { Logger } from './log';
import { createToolServer, unavailableToolReasons } from './mcp/tool-server';
import { checkHostSetup } from './security/host-checks';
import { preparePrivateDirectory } from './security/private-directory';
import { RUNNER_VERSION } from './version';
import { buildManifest } from './workspace/manifest';
import {
  commandOutputDirectory,
  createCommandExecutor,
  createRunnerFileSystem,
  createRunnerTools,
} from './workspace/runner-tools';

/** The file helper is this entry point started again, with the same Node. */
const RUNNER_ENTRY = {
  command: process.execPath,
  args: [...process.execArgv, process.argv[1]],
};

export interface RunnerOptions {
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly logger: Logger;
  /** Aborting it disconnects and makes {@link runRunner} resolve. */
  readonly signal: AbortSignal;
}

/**
 * Starts the runner from the host configuration and keeps it connected until
 * `signal` aborts. Throws a FatalError when it must stop.
 */
export async function runRunner(options: RunnerOptions): Promise<void> {
  const { logger } = options;
  const config = await loadRunnerConfig(options.env);
  logStart(config, logger);
  await preparePrivateDirectory(config.stateDirectory, 'state directory');
  const executor = config.shell && createCommandExecutor(config.shell);
  if (executor) {
    await preparePrivateDirectory(
      commandOutputDirectory(config.stateDirectory),
      'command output directory',
    );
  }
  await checkHostSetup(config, { executor });
  const fileSystem = await createRunnerFileSystem(config, RUNNER_ENTRY);
  const tools = createRunnerTools(config, executor, fileSystem);
  const manifest = await buildManifest(config, tools, logger);
  logger.info(
    `Offering ${manifest.tools.map((tool) => tool.name).join(', ')}; ${manifest.skills.length} skills; instructions ${manifest.instructions === null ? 'none' : 'from AGENTS.md'}.`,
  );
  const unavailable = unavailableToolReasons(config);
  const api = createCoreApi({
    apiUrl: config.apiUrl,
    proxy: config.proxy,
    userAgent: `ayunis-environment-runner/${RUNNER_VERSION}`,
  });
  try {
    await runConnection({
      api,
      store: new CredentialStore(config.stateDirectory),
      setupToken: config.setupToken,
      manifest,
      runnerVersion: RUNNER_VERSION,
      createServer: () =>
        createToolServer({ tools, unavailable, version: RUNNER_VERSION }),
      logger,
      signal: options.signal,
    });
  } finally {
    await api.close();
    await fileSystem.close();
  }
}

function logStart(config: RunnerConfig, logger: Logger): void {
  logger.info(
    `Environment runner ${RUNNER_VERSION} for ${config.apiUrl}: working directory ${config.workingDirectory}, files ${config.files}, shell ${config.shell ? 'on' : 'off'}.`,
  );
  const proxy = config.proxy.httpsProxy || config.proxy.httpProxy;
  if (proxy) logger.info(`Using the proxy ${withoutCredentials(proxy)}.`);
  if (config.plugins.length > 0) {
    logger.warn(
      `${config.plugins.length} Agent Plugin path(s) are configured. This runner version does not load plugins yet; they are ignored.`,
    );
  }
}

function withoutCredentials(url: string): string {
  try {
    const parsed = new URL(url);
    parsed.username = '';
    parsed.password = '';
    return parsed.href;
  } catch {
    return '(invalid proxy URL)';
  }
}
