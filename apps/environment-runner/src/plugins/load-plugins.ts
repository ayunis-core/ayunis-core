import fs from 'node:fs/promises';
import path from 'node:path';

import type {
  ManifestInvalidItem,
  ManifestWarning,
} from '@ayunis/environment-protocol';

import { describeError } from '@/log';
import { isWithin } from '@/paths';
import { readContainedFile } from '@/workspace/contained-file';
import { type ScannedSkill, scanSkills } from '@/workspace/skills';
import { parseMcpConfig, type ServerConfig } from './mcp-config';
import { parsePluginJson } from './plugin-json';

const MAX_CONFIG_BYTES = 1024 * 1024;

export interface LoadedPlugin {
  readonly name: string;
  /** The canonical plugin root (PLUGIN_ROOT). */
  readonly root: string;
  readonly skills: readonly ScannedSkill[];
  readonly servers: readonly ServerConfig[];
}

/** Skipped plugins and components, and parts that were ignored. */
export interface Findings {
  readonly invalidItems: ManifestInvalidItem[];
  readonly warnings: ManifestWarning[];
}

export interface PluginLocations {
  readonly canonicalWorkingDirectory: string;
  readonly canonicalStateDirectory: string;
  /** Whether the AI's file tools can change the working directory. */
  readonly workingDirectoryWritable: boolean;
}

/**
 * Loads the configured plugins per Agent Plugins 1.1.0 without starting
 * anything. An invalid plugin is skipped; within a valid plugin, an invalid
 * skills directory, skill, `mcp.json` or server entry is skipped on its own.
 */
export async function loadPlugins(
  paths: readonly string[],
  locations: PluginLocations,
  findings: Findings,
): Promise<LoadedPlugin[]> {
  const plugins: LoadedPlugin[] = [];
  for (const configuredPath of paths) {
    try {
      const plugin = await loadPlugin(configuredPath, locations, findings);
      const loaded = plugins.find((other) => other.name === plugin.name);
      if (loaded !== undefined) {
        throw new Error(
          `Another plugin named ${plugin.name} is already loaded from ${loaded.root}.`,
        );
      }
      plugins.push(plugin);
    } catch (error) {
      findings.invalidItems.push({
        kind: 'plugin',
        path: configuredPath,
        reason: describeError(error),
      });
    }
  }
  return plugins;
}

async function loadPlugin(
  configuredPath: string,
  locations: PluginLocations,
  findings: Findings,
): Promise<LoadedPlugin> {
  const root = await canonicalRoot(configuredPath, locations);
  const manifest = await readConfig(root, 'plugin.json');
  if (manifest === undefined) {
    throw new Error('The directory has no plugin.json.');
  }
  const { name, specVersion, unknownFields } = parsePluginJson(manifest);
  const report = { name, findings };
  for (const field of unknownFields) {
    warn(report, path.join(root, 'plugin.json'), unknownFieldMessage(field));
  }
  if (await exists(path.join(root, 'hooks.json'))) {
    warn(
      report,
      path.join(root, 'hooks.json'),
      'Hooks are not supported by the environment runner; hooks.json is ignored.',
    );
  }
  const skills = await loadSkills(root, report);
  const servers = await loadServers(root, specVersion, report);
  return { name, root, skills, servers };
}

async function canonicalRoot(
  configuredPath: string,
  locations: PluginLocations,
): Promise<string> {
  let root: string;
  try {
    root = await fs.realpath(configuredPath);
  } catch (error) {
    throw new Error(
      `Can't open the plugin directory: ${describeError(error)}`,
      {
        cause: error,
      },
    );
  }
  if (!(await fs.stat(root)).isDirectory()) {
    throw new Error('The plugin path is not a directory.');
  }
  const state = locations.canonicalStateDirectory;
  if (isWithin(root, state) || isWithin(state, root)) {
    throw new Error(
      "The plugin directory overlaps the runner's state directory.",
    );
  }
  if (
    locations.workingDirectoryWritable &&
    isWithin(locations.canonicalWorkingDirectory, root)
  ) {
    throw new Error(
      'The plugin lies inside the working directory, whose files the AI can change. Mount plugins outside the working directory.',
    );
  }
  return root;
}

interface Report {
  readonly name: string;
  readonly findings: Findings;
}

function warn(report: Report, file: string, message: string): void {
  report.findings.warnings.push({ name: report.name, path: file, message });
}

function skip(report: Report, file: string, reason: string): void {
  report.findings.invalidItems.push({
    kind: 'plugin',
    name: report.name,
    path: file,
    reason,
  });
}

function unknownFieldMessage(field: string): string {
  return `plugin.json has the unknown field "${field.slice(0, 100)}"; it is ignored.`;
}

async function loadSkills(
  root: string,
  report: Report,
): Promise<ScannedSkill[]> {
  const scan = await scanSkills(path.join(root, 'skills'), {
    canonicalRoot: root,
    description: 'the plugin',
  });
  for (const item of scan.invalidItems) {
    report.findings.invalidItems.push({
      ...item,
      name:
        item.name === undefined ? report.name : `${report.name}/${item.name}`,
    });
  }
  return scan.skills;
}

async function loadServers(
  root: string,
  specVersion: string,
  report: Report,
): Promise<ServerConfig[]> {
  const file = path.join(root, 'mcp.json');
  try {
    const text = await readConfig(root, 'mcp.json');
    if (text === undefined) return [];
    const config = parseMcpConfig(text, specVersion);
    for (const { name, reason } of config.skipped) {
      skip(report, file, `MCP server "${name}" is skipped. ${reason}`);
    }
    return config.servers;
  } catch (error) {
    skip(
      report,
      file,
      `MCP servers of this plugin are disabled. ${describeError(error)}`,
    );
    return [];
  }
}

/** A JSON document at the plugin root, or undefined when there is none. */
async function readConfig(
  root: string,
  file: string,
): Promise<string | undefined> {
  const content = await readContainedFile(
    root,
    path.join(root, file),
    MAX_CONFIG_BYTES,
  );
  if (content.kind === 'missing') return undefined;
  if (content.kind === 'invalid') {
    throw new Error(`${file}: ${content.reason}`);
  }
  return content.text;
}

async function exists(file: string): Promise<boolean> {
  try {
    await fs.lstat(file);
    return true;
  } catch {
    return false;
  }
}
