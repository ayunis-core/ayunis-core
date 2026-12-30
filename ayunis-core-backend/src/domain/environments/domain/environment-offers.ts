import type { EnvironmentManifest } from '@ayunis/environment-protocol';

/** The file and shell tools every runner offers within the host's limits. */
const WORKSPACE_TOOL_NAMES: ReadonlySet<string> = new Set([
  'read',
  'write',
  'edit',
  'bash',
]);

/** What an environment lets the AI do, as the user is told before allowing it. */
export interface EnvironmentOffers {
  readonly readFiles: boolean;
  readonly changeFiles: boolean;
  readonly runCommands: boolean;
  /** Tools beyond the file and shell tools, such as those of plugins. */
  readonly useTools: boolean;
}

export function environmentOffers(
  manifest: EnvironmentManifest | null,
): EnvironmentOffers {
  if (!manifest) {
    return {
      readFiles: false,
      changeFiles: false,
      runCommands: false,
      useTools: false,
    };
  }
  const toolNames = manifest.tools.map((tool) => tool.name);
  return {
    readFiles: toolNames.includes('read'),
    changeFiles: manifest.capabilities.files === 'read-write',
    runCommands: manifest.capabilities.shell,
    useTools: toolNames.some((name) => !WORKSPACE_TOOL_NAMES.has(name)),
  };
}
