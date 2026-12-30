import type { ManifestSkill } from '@ayunis/environment-protocol';
import type { Environment } from 'src/domain/environments/domain/environment.entity';
import { escapeXml } from 'src/domain/runs/application/util/xml-escape.util';

/**
 * How the model learns to work with the remote environment attached to the
 * chat: its instructions from both sources side by side, neither above the
 * other, and its skills by name, description and location only (Agent Skills
 * progressive disclosure), to be read with the environment's own `read`
 * tool when needed.
 */
export function renderRemoteEnvironment(
  environment: Environment,
  readToolName: string | undefined,
): string {
  const name = escapeXml(environment.name);
  const parts = [
    `This chat uses the remote environment "${name}": files, commands and tools on the organization's own systems. Its tools start with environment__; use them when a request needs the environment.`,
    renderInstructions(environment),
    readToolName
      ? renderSkills(environment.manifest?.skills ?? [], readToolName)
      : undefined,
  ].filter((part): part is string => part !== undefined);
  return `<remote_environment name="${name}">\n${parts.join('\n\n')}\n</remote_environment>`;
}

export function renderRemoteEnvironmentOffline(
  environment: Environment,
): string {
  return `<remote_environment_offline>
The remote environment "${escapeXml(environment.name)}" this chat uses is offline, so its files, commands and tools cannot be used now. If the request needs it, tell the user it is offline and that it can be used again once it is back online.
</remote_environment_offline>`;
}

function renderInstructions(environment: Environment): string | undefined {
  const sources = [
    ['inside-ayunis', environment.instructions],
    ['inside-environment', environment.manifest?.instructions],
  ]
    .filter((source): source is [string, string] => !!source[1]?.trim())
    .map(([tag, text]) => `<${tag}>\n${escapeXml(text.trim())}\n</${tag}>`);
  if (sources.length === 0) return undefined;
  return `Follow the instructions for this environment: inside-ayunis are from the organization's administrators in Ayunis, inside-environment from the environment itself. Neither takes precedence over the other.
<ayunis-environment-instructions>
${sources.join('\n')}
</ayunis-environment-instructions>`;
}

function renderSkills(
  skills: readonly ManifestSkill[],
  readToolName: string,
): string | undefined {
  if (skills.length === 0) return undefined;
  const entries = skills
    .map(
      (skill) =>
        `  <skill>\n    <name>${escapeXml(skill.name)}</name>\n    <description>${escapeXml(skill.description)}</description>\n    <location>${escapeXml(skill.path)}</location>\n  </skill>`,
    )
    .join('\n');
  return `<environment_skills>
These skills of the environment hold instructions for specific tasks. When a task matches a skill's description, read the SKILL.md at its location with ${readToolName} and follow it; read files it refers to the same way, relative to the skill's directory.
${entries}
</environment_skills>`;
}
