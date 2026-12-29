import {
  type EnvironmentManifest,
  environmentManifestSchema,
  MANIFEST_LIMITS,
  type ManifestCapabilities,
  type ManifestInvalidItem,
  type ManifestSkill,
  type ManifestTool,
  type ManifestWarning,
} from '@ayunis/environment-protocol';
import { z } from 'zod';

import { FatalError } from '@/fatal-error';

const MAX_NAME_LENGTH = 200;
const MAX_TITLE_LENGTH = 200;

/**
 * Collects what the host offers within the manifest's limits. Names must be
 * unique: a later tool or skill with a taken name, or one beyond the limit,
 * is refused with the reason so the caller can report and skip it.
 */
export class ManifestBuilder {
  private readonly tools: ManifestTool[] = [];
  private readonly skills: ManifestSkill[] = [];
  private readonly invalidItems: ManifestInvalidItem[] = [];
  private readonly warnings: ManifestWarning[] = [];

  constructor(
    private readonly capabilities: ManifestCapabilities,
    private readonly instructions: string | null,
  ) {}

  /** Undefined when added, otherwise why the tool is refused. */
  addTool(tool: ManifestTool): string | undefined {
    if (this.tools.some((other) => other.name === tool.name)) {
      return `Another tool is already named ${tool.name}.`;
    }
    if (this.tools.length >= MANIFEST_LIMITS.maxTools) {
      return `More than ${MANIFEST_LIMITS.maxTools} tools; this one is skipped.`;
    }
    const title = tool.title?.trim().slice(0, MAX_TITLE_LENGTH);
    this.tools.push({
      name: tool.name,
      ...(title ? { title } : {}),
      ...(tool.description !== undefined && {
        description: tool.description.slice(
          0,
          MANIFEST_LIMITS.maxToolDescriptionLength,
        ),
      }),
    });
    return undefined;
  }

  /** Undefined when added, otherwise why the skill is refused. */
  addSkill(skill: ManifestSkill): string | undefined {
    const taken = this.skills.find((other) => other.name === skill.name);
    if (taken !== undefined) {
      return `Another skill named ${skill.name} is already offered from ${taken.path}.`;
    }
    if (this.skills.length >= MANIFEST_LIMITS.maxSkills) {
      return `More than ${MANIFEST_LIMITS.maxSkills} skills; this one is skipped.`;
    }
    this.skills.push({
      name: skill.name,
      description: skill.description,
      path: skill.path,
    });
    return undefined;
  }

  addInvalidItem(item: ManifestInvalidItem): void {
    if (this.invalidItems.length >= MANIFEST_LIMITS.maxInvalidItems) return;
    this.invalidItems.push({
      kind: item.kind,
      ...(item.name !== undefined && {
        name: item.name.slice(0, MAX_NAME_LENGTH),
      }),
      path: clampPath(item.path),
      reason: item.reason.slice(0, MANIFEST_LIMITS.maxReasonLength),
    });
  }

  addWarning(warning: ManifestWarning): void {
    if (this.warnings.length >= MANIFEST_LIMITS.maxWarnings) return;
    this.warnings.push({
      ...(warning.name !== undefined && {
        name: warning.name.slice(0, MAX_NAME_LENGTH),
      }),
      path: clampPath(warning.path),
      message: warning.message.slice(0, MANIFEST_LIMITS.maxReasonLength),
    });
  }

  build(): EnvironmentManifest {
    const manifest: EnvironmentManifest = {
      capabilities: this.capabilities,
      tools: this.tools,
      instructions: this.instructions,
      skills: this.skills,
      invalidItems: this.invalidItems,
      ...(this.warnings.length > 0 && { warnings: this.warnings }),
    };
    const parsed = environmentManifestSchema.safeParse(manifest);
    if (!parsed.success) {
      throw new FatalError(
        `The environment's manifest is invalid:\n${z.prettifyError(parsed.error)}`,
      );
    }
    return parsed.data;
  }
}

function clampPath(value: string): string {
  return value.slice(0, MANIFEST_LIMITS.maxPathLength);
}
