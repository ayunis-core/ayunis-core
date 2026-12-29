import fs from 'node:fs/promises';
import path from 'node:path';

import type { EnvironmentManifest } from '@ayunis/environment-protocol';
import type { CommandExecutor, WorkspaceTool } from '@ayunis/workspace-tools';

import type { RunnerConfig } from '@/config/runner-config';
import { createProxyDispatcher } from '@/connection/core-api';
import type {
  RunnerEntry,
  RunnerFileSystem,
} from '@/file-helper/command-user-file-system';
import type { Logger } from '@/log';
import { isWithin } from '@/paths';
import {
  type Findings,
  type LoadedPlugin,
  loadPlugins,
} from '@/plugins/load-plugins';
import {
  commandAccessProblem,
  workingDirectoryAccessProblem,
} from '@/plugins/plugin-access';
import { preparePluginData } from '@/plugins/plugin-data';
import {
  type PluginServers,
  type PluginTool,
  startPluginServers,
} from '@/plugins/plugin-servers';
import { loadInstructions } from '@/workspace/instructions';
import { ManifestBuilder } from '@/workspace/manifest';
import { type MountEntry, parseMountInfo } from '@/security/mount-info';
import {
  createRunnerFileSystem,
  createRunnerTools,
} from '@/workspace/runner-tools';
import { type ScannedSkill, scanSkills } from '@/workspace/skills';

const SKILLS_DIRECTORY = path.join('.agents', 'skills');

export interface PluginSetup {
  readonly plugins: readonly LoadedPlugin[];
  /** PLUGIN_DATA per plugin that runs a stdio server. */
  readonly dataDirectories: ReadonlyMap<string, string>;
  readonly findings: Findings;
}

/**
 * Loads the configured plugins, skips those the AI could change, and
 * prepares PLUGIN_DATA for those with stdio servers. Runs
 * before the host checks, which verify that commands can't enter the state
 * directory that holds the plugin data.
 */
export async function loadConfiguredPlugins(
  config: RunnerConfig,
  readMountInfo: () => Promise<string> = readOwnMountInfo,
): Promise<PluginSetup> {
  const findings: Findings = { invalidItems: [], warnings: [] };
  if (config.plugins.length === 0) {
    return { plugins: [], dataDirectories: new Map(), findings };
  }
  // A missing working directory is reported by the host checks.
  const canonicalWorkingDirectory = await fs
    .realpath(config.workingDirectory)
    .catch(() => config.workingDirectory);
  const loaded = await loadPlugins(
    config.plugins,
    {
      canonicalWorkingDirectory,
      canonicalStateDirectory: await fs.realpath(config.stateDirectory),
      workingDirectoryWritable: config.files === 'read-write',
    },
    findings,
  );
  const plugins = await withoutChangeableByTheAi(loaded, findings, {
    config,
    canonicalWorkingDirectory,
    readMountInfo,
  });
  const withStdio = plugins
    .filter((plugin) => plugin.servers.some((s) => s.type === 'stdio'))
    .map((plugin) => plugin.name);
  const dataDirectories = await preparePluginData(config, withStdio);
  return { plugins, dataDirectories, findings };
}

/**
 * Without mount information (outside Linux), every mount counts as writable,
 * which only makes the check stricter.
 */
async function mountsOrNone(
  readMountInfo: () => Promise<string>,
): Promise<MountEntry[]> {
  try {
    return parseMountInfo(await readMountInfo());
  } catch {
    return [];
  }
}

function readOwnMountInfo(): Promise<string> {
  return fs.readFile('/proc/self/mountinfo', 'utf8');
}

/**
 * Skips the plugins the AI could change: with the shell on, those the command
 * user can change (the file tools then work as the command user as well);
 * with the shell off and files read-write, those with files in the working
 * directory.
 */
async function withoutChangeableByTheAi(
  plugins: readonly LoadedPlugin[],
  findings: Findings,
  host: {
    readonly config: RunnerConfig;
    readonly canonicalWorkingDirectory: string;
    readonly readMountInfo: () => Promise<string>;
  },
): Promise<LoadedPlugin[]> {
  const { config, canonicalWorkingDirectory } = host;
  let problemOf: (root: string) => Promise<string | undefined>;
  if (config.shell) {
    const { commandUser } = config.shell;
    const mounts = await mountsOrNone(host.readMountInfo);
    problemOf = (root) => commandAccessProblem(root, commandUser, mounts);
  } else if (config.files === 'read-write') {
    problemOf = (root) =>
      workingDirectoryAccessProblem(root, canonicalWorkingDirectory);
  } else {
    return [...plugins];
  }
  const kept: LoadedPlugin[] = [];
  for (const plugin of plugins) {
    const problem = await problemOf(plugin.root);
    if (problem === undefined) {
      kept.push(plugin);
    } else {
      findings.invalidItems.push({
        kind: 'plugin',
        name: plugin.name,
        path: plugin.root,
        reason: problem,
      });
    }
  }
  return kept;
}

export interface Environment {
  readonly manifest: EnvironmentManifest;
  readonly tools: readonly WorkspaceTool[];
  readonly pluginTools: readonly PluginTool[];
  /** Stops the plugins' MCP servers. */
  close(): Promise<void>;
}

/**
 * What the host offers, read once at start: changes on the host apply after
 * the runner restarts. Starts the plugins' MCP servers.
 */
export async function startEnvironment(
  config: RunnerConfig,
  executor: CommandExecutor | undefined,
  setup: PluginSetup,
  logger: Logger,
  entry: RunnerEntry,
): Promise<Environment> {
  const dispatcher = createProxyDispatcher(config.proxy);
  let servers: PluginServers | undefined;
  let fileSystem: RunnerFileSystem | undefined;
  const close = async () => {
    await servers?.close();
    await fileSystem?.close();
    await dispatcher.close();
  };
  try {
    servers = await startPluginServers(setup.plugins, {
      config,
      dataDirectories: setup.dataDirectories,
      dispatcher,
      findings: setup.findings,
      logger,
    });
    const { fileSystem: files, ...offer } = await describeOffer(
      config,
      { executor, entry },
      setup,
      servers,
      logger,
    );
    fileSystem = files;
    return { ...offer, close };
  } catch (error) {
    await close();
    throw error;
  }
}

interface Tooling {
  readonly executor: CommandExecutor | undefined;
  /** Starts the file helper. */
  readonly entry: RunnerEntry;
}

async function describeOffer(
  config: RunnerConfig,
  tooling: Tooling,
  setup: PluginSetup,
  servers: PluginServers,
  logger: Logger,
) {
  const canonicalWorkingDirectory = await fs.realpath(config.workingDirectory);
  const builder = new ManifestBuilder(
    { files: config.files, shell: config.shell !== undefined },
    await loadInstructions(
      config.workingDirectory,
      canonicalWorkingDirectory,
      logger,
    ),
  );
  const workspaceSkills = await scanSkills(
    path.join(config.workingDirectory, SKILLS_DIRECTORY),
    {
      canonicalRoot: canonicalWorkingDirectory,
      description: 'the working directory',
    },
  );
  setup.findings.invalidItems.unshift(...workspaceSkills.invalidItems);
  addSkills(builder, workspaceSkills.skills, setup.findings);
  const pluginSkillDirectories: string[] = [];
  for (const plugin of setup.plugins) {
    const added = addSkills(
      builder,
      plugin.skills,
      setup.findings,
      plugin.name,
    );
    pluginSkillDirectories.push(
      ...(await readableSkillDirectories(plugin, added)),
    );
  }
  const { fileSystem, tools } = await builtInTools(
    config,
    tooling,
    pluginSkillDirectories,
  );
  for (const tool of tools) builder.addTool(tool);
  const pluginTools = servers.tools.filter((tool) =>
    addPluginTool(builder, tool, setup.findings),
  );
  report(builder, setup.findings, logger);
  return { manifest: builder.build(), tools, pluginTools, fileSystem };
}

async function builtInTools(
  config: RunnerConfig,
  tooling: Tooling,
  skillDirectories: readonly string[],
) {
  const fileSystem = await createRunnerFileSystem(
    config,
    tooling.entry,
    skillDirectories,
  );
  return {
    fileSystem,
    tools: createRunnerTools(
      config,
      tooling.executor,
      fileSystem,
      skillDirectories,
    ),
  };
}

function addSkills(
  builder: ManifestBuilder,
  skills: readonly ScannedSkill[],
  findings: Findings,
  plugin?: string,
): ScannedSkill[] {
  return skills.filter((skill) => {
    const refused = builder.addSkill(skill);
    if (refused !== undefined) {
      findings.invalidItems.push({
        kind: 'skill',
        name: plugin === undefined ? skill.name : `${plugin}/${skill.name}`,
        path: skill.path,
        reason: refused,
      });
    }
    return refused === undefined;
  });
}

/**
 * The plugin's `skills` directory, plus the directories of skills that link
 * elsewhere inside the plugin, so `read` can open every offered skill.
 */
async function readableSkillDirectories(
  plugin: LoadedPlugin,
  skills: readonly ScannedSkill[],
): Promise<string[]> {
  if (skills.length === 0) return [];
  const skillsRoot = await fs.realpath(path.join(plugin.root, 'skills'));
  const directories = new Set(
    skills.map((skill) =>
      isWithin(skillsRoot, skill.directory) ? skillsRoot : skill.directory,
    ),
  );
  return [...directories];
}

function addPluginTool(
  builder: ManifestBuilder,
  tool: PluginTool,
  findings: Findings,
): boolean {
  const { definition } = tool;
  const refused = builder.addTool({
    name: tool.name,
    title: definition.title ?? definition.annotations?.title,
    description: definition.description,
  });
  if (refused !== undefined) {
    findings.invalidItems.push({
      kind: 'plugin',
      name: tool.plugin,
      path: tool.configPath,
      reason: `The tool ${tool.name} is skipped: ${refused}`,
    });
  }
  return refused === undefined;
}

function report(
  builder: ManifestBuilder,
  findings: Findings,
  logger: Logger,
): void {
  for (const item of findings.invalidItems) {
    logger.warn(`Skipping the ${item.kind} at ${item.path}: ${item.reason}`);
    builder.addInvalidItem(item);
  }
  for (const warning of findings.warnings) {
    logger.warn(`${warning.path}: ${warning.message}`);
    builder.addWarning(warning);
  }
}
