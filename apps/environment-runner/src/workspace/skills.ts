import fs from 'node:fs/promises';
import path from 'node:path';

import type {
  ManifestInvalidItem,
  ManifestSkill,
} from '@ayunis/environment-protocol';

import { describeError } from '@/log';
import { isWithin } from '@/paths';
import { readContainedFile } from './contained-file';
import { parseSkillFrontmatter } from './skill-frontmatter';

const SKILL_FILE = 'SKILL.md';
const MAX_SKILL_FILE_BYTES = 1024 * 1024;

export interface ScannedSkill extends ManifestSkill {
  /** The skill's canonical directory, which `read` must be able to open. */
  readonly directory: string;
}

export interface SkillScan {
  readonly skills: ScannedSkill[];
  readonly invalidItems: ManifestInvalidItem[];
}

export interface SkillBoundary {
  /** Everything must resolve inside this canonical directory. */
  readonly canonicalRoot: string;
  /** How reasons name the boundary, e.g. "the working directory". */
  readonly description: string;
}

/**
 * Finds the skills in `skillsDirectory`: each immediate child directory with
 * a `SKILL.md`. Paths are canonical, so the environment's `read` tool opens
 * them as reported. An invalid skill is skipped with its reason and the
 * others still load.
 */
export async function scanSkills(
  skillsDirectory: string,
  boundary: SkillBoundary,
): Promise<SkillScan> {
  const scan: SkillScan = { skills: [], invalidItems: [] };
  const canonicalRoot = await fs.realpath(skillsDirectory).catch(() => null);
  if (canonicalRoot === null) return scan;
  if (!isWithin(boundary.canonicalRoot, canonicalRoot)) {
    scan.invalidItems.push({
      kind: 'skill',
      path: skillsDirectory,
      reason: `The skills directory is a symbolic link to a location outside ${boundary.description}.`,
    });
    return scan;
  }
  let entries;
  try {
    entries = await fs.readdir(canonicalRoot, { withFileTypes: true });
  } catch (error) {
    scan.invalidItems.push({
      kind: 'skill',
      path: skillsDirectory,
      reason: `Can't list the skills directory: ${describeError(error)}`,
    });
    return scan;
  }
  const names = entries
    .filter((entry) => entry.isDirectory() || entry.isSymbolicLink())
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));
  for (const name of names) {
    await addSkill(scan, path.join(canonicalRoot, name), boundary);
  }
  return scan;
}

async function addSkill(
  scan: SkillScan,
  skillDirectory: string,
  boundary: SkillBoundary,
): Promise<void> {
  const directoryName = path.basename(skillDirectory);
  const file = path.join(skillDirectory, SKILL_FILE);
  const content = await readContainedFile(
    boundary.canonicalRoot,
    file,
    MAX_SKILL_FILE_BYTES,
  );
  if (content.kind === 'missing') return;
  const invalid = (reason: string) => {
    scan.invalidItems.push({
      kind: 'skill',
      name: directoryName,
      path: file,
      reason,
    });
  };
  if (content.kind === 'invalid') {
    invalid(content.reason);
    return;
  }
  try {
    const { name, description } = parseSkillFrontmatter(
      content.text,
      directoryName,
    );
    scan.skills.push({
      name,
      description,
      path: content.canonical,
      directory: path.dirname(content.canonical),
    });
  } catch (error) {
    invalid(describeError(error));
  }
}
