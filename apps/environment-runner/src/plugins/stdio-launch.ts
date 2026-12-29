import fs from 'node:fs/promises';
import path from 'node:path';

import { DEFAULT_COMMAND_PATH } from '@ayunis/workspace-tools';

import { describeError } from '@/log';
import { isWithin } from '@/paths';
import type { StdioServerConfig } from './mcp-config';

/** Harmless locale settings passed on from the runner's own environment. */
const INHERITED_VARIABLES = ['LANG', 'LC_ALL', 'TZ'] as const;

export interface StdioLaunch {
  /** A bare name (resolved through PATH) or a canonical path in the plugin. */
  readonly command: string;
  readonly args: readonly string[];
  readonly env: Readonly<Record<string, string>>;
  readonly cwd: string;
}

export interface PluginDirectories {
  /** Canonical plugin root. */
  readonly root: string;
  /** The plugin's PLUGIN_DATA directory. */
  readonly data: string;
}

/**
 * How to start a stdio server: the command resolved inside the plugin, the
 * placeholders expanded, the working directory contained, and an environment
 * that holds nothing of the runner's own settings. Throws with the reason
 * when the entry is invalid.
 */
export async function resolveStdioLaunch(
  server: StdioServerConfig,
  directories: PluginDirectories,
): Promise<StdioLaunch> {
  const data = await fs.realpath(directories.data);
  const expand = (value: string) =>
    value.replace(/\$\{(PLUGIN_ROOT|PLUGIN_DATA)\}/g, (_, name) =>
      name === 'PLUGIN_ROOT' ? directories.root : data,
    );
  const env: Record<string, string> = {
    PATH: DEFAULT_COMMAND_PATH,
    HOME: data,
  };
  for (const name of INHERITED_VARIABLES) {
    const value = process.env[name];
    if (value !== undefined) env[name] = value;
  }
  for (const [name, value] of Object.entries(server.env)) {
    env[name] = expand(value);
  }
  env.PLUGIN_ROOT = directories.root;
  env.PLUGIN_DATA = data;
  return {
    command: await resolveCommand(server.command, directories.root),
    args: server.args.map(expand),
    env,
    cwd: await resolveCwd(server.cwd, directories.root, data, expand),
  };
}

async function resolveCommand(command: string, root: string): Promise<string> {
  if (!command.startsWith('./')) return command;
  const file = await containedPath(
    path.resolve(root, command),
    root,
    'command',
  );
  if (!(await fs.stat(file)).isFile()) {
    throw new Error(`The command ${command} is not a file.`);
  }
  return file;
}

async function resolveCwd(
  cwd: string | undefined,
  root: string,
  data: string,
  expand: (value: string) => string,
): Promise<string> {
  if (cwd === undefined) return root;
  const boundary = cwd.startsWith('${PLUGIN_DATA}') ? data : root;
  const directory = await containedPath(
    path.resolve(root, expand(cwd)),
    boundary,
    'cwd',
  );
  if (!(await fs.stat(directory)).isDirectory()) {
    throw new Error(`The working directory ${cwd} is not a directory.`);
  }
  return directory;
}

/** The canonical path, which must stay inside the canonical `boundary`. */
async function containedPath(
  candidate: string,
  boundary: string,
  field: string,
): Promise<string> {
  const outside = `"${field}" resolves outside ${boundary}.`;
  if (!isWithin(boundary, candidate)) throw new Error(outside);
  let canonical: string;
  try {
    canonical = await fs.realpath(candidate);
  } catch (error) {
    throw new Error(`"${field}" can't be resolved: ${describeError(error)}`, {
      cause: error,
    });
  }
  if (!isWithin(boundary, canonical)) throw new Error(outside);
  return canonical;
}
