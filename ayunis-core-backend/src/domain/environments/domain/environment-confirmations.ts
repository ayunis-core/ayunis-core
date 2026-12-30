const FILE_CHANGE_TOOLS: ReadonlySet<string> = new Set(['write', 'edit']);
const COMMAND_TOOL = 'bash';
const READ_TOOL = 'read';

/**
 * Which of an environment's tools wait for the user's confirmation in the
 * chat before every call. The names of the runner's file and shell tools
 * always fall under their category; every other tool is confirmed only when
 * listed by name, so a plugin tool that later disappears keeps its setting.
 */
export class EnvironmentConfirmations {
  /** `write` and `edit`. */
  readonly fileChanges: boolean;
  /** `bash`. */
  readonly commands: boolean;
  /** Names of other tools, such as those of plugins, as the runner lists them. */
  readonly pluginTools: readonly string[];

  constructor(params: {
    fileChanges: boolean;
    commands: boolean;
    pluginTools: readonly string[];
  }) {
    this.fileChanges = params.fileChanges;
    this.commands = params.commands;
    this.pluginTools = [...new Set(params.pluginTools)].sort((a, b) =>
      a.localeCompare(b),
    );
  }

  static none(): EnvironmentConfirmations {
    return new EnvironmentConfirmations({
      fileChanges: false,
      commands: false,
      pluginTools: [],
    });
  }

  /** `toolName` as the runner lists it. */
  requiresConfirmation(toolName: string): boolean {
    if (toolName === READ_TOOL) return false;
    if (FILE_CHANGE_TOOLS.has(toolName)) return this.fileChanges;
    if (toolName === COMMAND_TOOL) return this.commands;
    return this.pluginTools.includes(toolName);
  }
}
