import fs from 'node:fs/promises';
import path from 'node:path';

import {
  type EnvironmentManifest,
  environmentManifestSchema,
} from '@ayunis/environment-protocol';
import type { WorkspaceTool } from '@ayunis/workspace-tools';
import { z } from 'zod';

import type { RunnerConfig } from '@/config/runner-config';
import { FatalError } from '@/fatal-error';
import type { Logger } from '@/log';
import { loadInstructions } from './instructions';
import { scanSkills } from './skills';

const SKILLS_DIRECTORY = path.join('.agents', 'skills');

/**
 * What the host offers, read once at start: changes on the host apply after
 * the runner restarts.
 */
export async function buildManifest(
  config: RunnerConfig,
  tools: readonly WorkspaceTool[],
  logger: Logger,
): Promise<EnvironmentManifest> {
  const canonicalWorkingDirectory = await fs.realpath(config.workingDirectory);
  const skills = await scanSkills(
    path.join(config.workingDirectory, SKILLS_DIRECTORY),
    canonicalWorkingDirectory,
  );
  for (const item of skills.invalidItems) {
    logger.warn(`Skipping the skill at ${item.path}: ${item.reason}`);
  }
  const manifest: EnvironmentManifest = {
    capabilities: {
      files: config.files,
      shell: config.shell !== undefined,
    },
    tools: tools.map((tool) => ({
      name: tool.name,
      description: tool.description,
    })),
    instructions: await loadInstructions(
      config.workingDirectory,
      canonicalWorkingDirectory,
      logger,
    ),
    skills: skills.skills,
    invalidItems: skills.invalidItems,
  };
  const parsed = environmentManifestSchema.safeParse(manifest);
  if (!parsed.success) {
    throw new FatalError(
      `The environment's manifest is invalid:\n${z.prettifyError(parsed.error)}`,
    );
  }
  return parsed.data;
}
