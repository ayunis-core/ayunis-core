import type { EnvironmentManifestDto } from '@ayunis/api-client';

/** Confirmed by category ("file changes", "commands") or never (`read`). */
const WORKSPACE_TOOL_NAMES: ReadonlySet<string> = new Set([
  'read',
  'write',
  'edit',
  'bash',
]);

export interface ConfirmablePluginTool {
  name: string;
  title?: string;
  description?: string;
  /** False for a confirmed tool the environment no longer offers. */
  available: boolean;
}

/**
 * The tools besides the file and shell tools that admins can have confirmed:
 * those the environment offers, then confirmed ones it no longer offers.
 */
export function confirmablePluginTools(
  manifest: EnvironmentManifestDto | null,
  confirmed: readonly string[],
): ConfirmablePluginTool[] {
  const offered = (manifest?.tools ?? [])
    .filter((tool) => !WORKSPACE_TOOL_NAMES.has(tool.name))
    .map((tool) => ({
      name: tool.name,
      title: tool.title,
      description: tool.description,
      available: true,
    }));
  const offeredNames = new Set(offered.map((tool) => tool.name));
  const unavailable = confirmed
    .filter((name) => !offeredNames.has(name))
    .map((name) => ({ name, available: false }));
  return [...offered, ...unavailable];
}
