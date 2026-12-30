import fs from 'node:fs/promises';
import path from 'node:path';

import {
  MANIFEST_LIMITS,
  type ManifestInvalidItem,
  type ManifestSkill,
} from '@ayunis/environment-protocol';

import { describeError } from '@/log';
import { isWithin } from '@/paths';
import { readContainedFile } from './contained-file';
import { parseSkillFrontmatter } from './skill-frontmatter';

const SKILL_FILE = 'SKILL.md';
const MAX_SKILL_FILE_BYTES = 1024 * 1024;

export interface SkillScan {
  readonly skills: ManifestSkill[];
  readonly invalidItems: ManifestInvalidItem[];
}

/**
 * Finds the skills in `skillsDirectory`: each immediate child directory with
 * a `SKILL.md`. Paths are reported as the environment's `read` tool sees
 * them. Everything must resolve inside `canonicalBoundary`; an invalid skill
 * is skipped with its reason and the others still load.
 */
export async function scanSkills(
  skillsDirectory: string,
  canonicalBoundary: string,
): Promise<SkillScan> {
  const scan: SkillScan = { skills: [], invalidItems: [] };
  const canonicalRoot = await fs.realpath(skillsDirectory).catch(() => null);
  if (canonicalRoot === null) return scan;
  if (!isWithin(canonicalBoundary, canonicalRoot)) {
    scan.invalidItems.push({
      kind: 'skill',
      path: skillsDirectory,
      reason:
        'The skills directory is a symbolic link to a location outside the working directory.',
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
    await addSkill(scan, skillsDirectory, name, canonicalBoundary);
  }
  return scan;
}

async function addSkill(
  scan: SkillScan,
  skillsDirectory: string,
  directoryName: string,
  canonicalBoundary: string,
): Promise<void> {
  const file = path.join(skillsDirectory, directoryName, SKILL_FILE);
  const content = await readContainedFile(
    canonicalBoundary,
    file,
    MAX_SKILL_FILE_BYTES,
  );
  if (content.kind === 'missing') return;
  const invalid = (reason: string) => {
    if (scan.invalidItems.length >= MANIFEST_LIMITS.maxInvalidItems) return;
    scan.invalidItems.push({
      kind: 'skill',
      name: directoryName.slice(0, 200),
      path: file,
      reason: reason.slice(0, MANIFEST_LIMITS.maxReasonLength),
    });
  };
  if (content.kind === 'invalid') {
    invalid(content.reason);
    return;
  }
  if (scan.skills.length >= MANIFEST_LIMITS.maxSkills) {
    invalid(
      `More than ${MANIFEST_LIMITS.maxSkills} skills; this one is skipped.`,
    );
    return;
  }
  try {
    const { name, description } = parseSkillFrontmatter(
      content.text,
      directoryName,
    );
    scan.skills.push({ name, description, path: file });
  } catch (error) {
    invalid(describeError(error));
  }
}
