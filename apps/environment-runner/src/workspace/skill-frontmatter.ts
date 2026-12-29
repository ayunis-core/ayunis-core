import { MANIFEST_LIMITS, skillNameSchema } from '@ayunis/environment-protocol';
import { parseDocument } from 'yaml';

export interface SkillFrontmatter {
  readonly name: string;
  readonly description: string;
}

/**
 * Validates the `SKILL.md` frontmatter fields the runner relies on, per the
 * Agent Skills specification: `name` (matching the skill's directory) and
 * `description`. Other fields are left to the agent. Throws with a reason an
 * admin can act on.
 */
export function parseSkillFrontmatter(
  markdown: string,
  directoryName: string,
): SkillFrontmatter {
  const metadata = readFrontmatter(markdown);
  return {
    name: requireName(metadata.name, directoryName),
    description: requireDescription(metadata.description),
  };
}

function readFrontmatter(markdown: string): Record<string, unknown> {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(markdown);
  if (!match) {
    throw new Error(
      'SKILL.md must start with YAML frontmatter between --- lines.',
    );
  }
  const document = parseDocument(match[1], { uniqueKeys: true });
  if (document.errors.length > 0) {
    throw new Error(`Invalid frontmatter: ${document.errors[0].message}`);
  }
  const metadata: unknown = document.toJS();
  if (
    typeof metadata !== 'object' ||
    metadata === null ||
    Array.isArray(metadata)
  ) {
    throw new Error('The frontmatter must be a YAML mapping.');
  }
  return metadata as Record<string, unknown>;
}

function requireName(name: unknown, directoryName: string): string {
  if (typeof name !== 'string' || !skillNameSchema.safeParse(name).success) {
    throw new Error(
      '"name" must be 1–64 lowercase letters, digits and single hyphens.',
    );
  }
  if (name !== directoryName) {
    throw new Error(`"name" must match the directory name "${directoryName}".`);
  }
  return name;
}

function requireDescription(description: unknown): string {
  const max = MANIFEST_LIMITS.maxSkillDescriptionLength;
  if (
    typeof description !== 'string' ||
    description.trim() === '' ||
    description.length > max
  ) {
    throw new Error(
      `"description" must be a non-empty text of at most ${max} characters.`,
    );
  }
  return description;
}
