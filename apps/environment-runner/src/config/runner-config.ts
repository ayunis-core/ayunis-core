import fs from 'node:fs/promises';
import path from 'node:path';

import { parseDocument } from 'yaml';
import { z } from 'zod';

import { FatalError } from '@/fatal-error';
import { describeError } from '@/log';
import { configFileSchema, IMAGE_COMMAND_HOME } from './config-file';

const DEFAULT_CONFIG_PATH = '/etc/environment-runner/config.yaml';
const DEFAULT_STATE_DIRECTORY = '/var/lib/environment-runner';

export interface ShellConfig {
  readonly allowedCommands: readonly RegExp[];
  readonly forbiddenCommands: readonly RegExp[];
  readonly maxTimeoutSeconds: number;
  readonly commandUser: { readonly uid: number; readonly gid: number };
  readonly environment: {
    readonly inherit: readonly string[];
    readonly set: Readonly<Record<string, string>>;
  };
}

export interface ProxyConfig {
  readonly httpProxy: string;
  readonly httpsProxy: string;
  readonly noProxy: string;
  /**
   * Additional trusted certificates (PEM) from NODE_EXTRA_CA_CERTS, for
   * proxies that inspect TLS. Node ignores the variable in the image, where
   * its binary has file capabilities, so the runner reads it itself.
   */
  readonly extraCaCertificates: string | undefined;
}

export interface RunnerConfig {
  /** Core's API base URL including `/api`, without a trailing slash. */
  readonly apiUrl: string;
  readonly setupToken: string | undefined;
  readonly proxy: ProxyConfig;
  readonly stateDirectory: string;
  readonly workingDirectory: string;
  readonly files: 'read-only' | 'read-write';
  /** Undefined when the shell is off. */
  readonly shell: ShellConfig | undefined;
  /** Absolute paths of Agent Plugin directories, in the configured order. */
  readonly plugins: readonly string[];
  /**
   * Runs the plugins' stdio MCP servers. Undefined runs them as the runner's
   * own user, which only tests do.
   */
  readonly pluginUser:
    { readonly uid: number; readonly gid: number } | undefined;
}

type Environment = Readonly<Record<string, string | undefined>>;

/**
 * Reads the host configuration: Ayunis URL, setup token and proxy from
 * environment variables, everything else from the YAML file. Throws a
 * {@link FatalError} that names the problem.
 */
export async function loadRunnerConfig(
  env: Environment,
): Promise<RunnerConfig> {
  const file = await readConfigFile(env);
  return {
    apiUrl: parseApiUrl(env.AYUNIS_API_URL),
    setupToken: nonEmpty(env.AYUNIS_SETUP_TOKEN),
    proxy: await proxyConfig(env),
    stateDirectory: absolute(
      env.ENVIRONMENT_RUNNER_STATE_DIR ?? DEFAULT_STATE_DIRECTORY,
      'ENVIRONMENT_RUNNER_STATE_DIR',
    ),
    workingDirectory: absolute(file.workingDirectory, 'workingDirectory'),
    files: file.files,
    shell: file.shell.enabled
      ? {
          allowedCommands: file.shell.allowedCommands.map((p) => new RegExp(p)),
          forbiddenCommands: file.shell.forbiddenCommands.map(
            (p) => new RegExp(p),
          ),
          maxTimeoutSeconds: file.shell.maxTimeoutSeconds,
          commandUser: file.shell.commandUser,
          environment: {
            inherit: file.shell.environment.inherit,
            set: { HOME: IMAGE_COMMAND_HOME, ...file.shell.environment.set },
          },
        }
      : undefined,
    plugins: file.plugins.map((plugin) => absolute(plugin, 'plugins')),
    pluginUser: file.pluginUser,
  };
}

async function readConfigFile(env: Environment) {
  const explicitPath = nonEmpty(env.ENVIRONMENT_RUNNER_CONFIG);
  const configPath = explicitPath ?? DEFAULT_CONFIG_PATH;
  let text: string;
  try {
    text = await fs.readFile(configPath, 'utf8');
  } catch (error) {
    if (explicitPath === undefined && isNotFound(error)) {
      return configFileSchema.parse({});
    }
    throw new FatalError(
      `Can't read the configuration file ${configPath}: ${describeError(error)}`,
    );
  }
  return parseConfigFile(text, configPath);
}

export function parseConfigFile(text: string, configPath: string) {
  const document = parseDocument(text, { uniqueKeys: true });
  if (document.errors.length > 0) {
    throw new FatalError(
      `The configuration file ${configPath} is not valid YAML: ${document.errors[0].message}`,
    );
  }
  const result = configFileSchema.safeParse(document.toJS() ?? {});
  if (!result.success) {
    throw new FatalError(
      `The configuration file ${configPath} is invalid:\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}

function parseApiUrl(value: string | undefined): string {
  const raw = nonEmpty(value);
  if (raw === undefined) {
    throw new FatalError(
      'AYUNIS_API_URL is not set. Set it to the API URL shown with the setup token, for example https://app.ayunis.de/api.',
    );
  }
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new FatalError(`AYUNIS_API_URL is not a valid URL: ${raw}`);
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new FatalError(`AYUNIS_API_URL must use https: ${raw}`);
  }
  if (url.username !== '' || url.password !== '' || url.search !== '') {
    throw new FatalError(
      'AYUNIS_API_URL must not contain credentials or a query string.',
    );
  }
  let href = url.href;
  while (href.endsWith('/')) href = href.slice(0, -1);
  return href;
}

/**
 * Explicit values, also when empty, so the proxy agent never falls back to
 * variables of another process environment than the one given.
 */
async function proxyConfig(env: Environment): Promise<ProxyConfig> {
  return {
    httpProxy: env.http_proxy ?? env.HTTP_PROXY ?? '',
    httpsProxy: env.https_proxy ?? env.HTTPS_PROXY ?? '',
    noProxy: env.no_proxy ?? env.NO_PROXY ?? '',
    extraCaCertificates: await readCaCertificates(
      nonEmpty(env.NODE_EXTRA_CA_CERTS),
    ),
  };
}

async function readCaCertificates(
  file: string | undefined,
): Promise<string | undefined> {
  if (file === undefined) return undefined;
  try {
    return await fs.readFile(file, 'utf8');
  } catch (error) {
    throw new FatalError(
      `Can't read the certificates in NODE_EXTRA_CA_CERTS (${file}): ${describeError(error)}`,
    );
  }
}

function absolute(dir: string, name: string): string {
  if (!path.isAbsolute(dir)) {
    throw new FatalError(`${name} must be an absolute path, got ${dir}.`);
  }
  return path.resolve(dir);
}

function nonEmpty(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed === undefined || trimmed === '' ? undefined : trimmed;
}

function isNotFound(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'ENOENT'
  );
}
