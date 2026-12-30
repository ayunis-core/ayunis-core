import path from 'node:path';

import { MANIFEST_LIMITS } from '@ayunis/environment-protocol';

import type { Logger } from '@/log';
import { readContainedFile } from './contained-file';

const INSTRUCTIONS_FILE = 'AGENTS.md';

/**
 * `AGENTS.md` of the working directory, or null when there is none. An
 * unusable file is skipped with a log message, like an invalid skill.
 */
export async function loadInstructions(
  workingDirectory: string,
  canonicalWorkingDirectory: string,
  logger: Logger,
): Promise<string | null> {
  const file = path.join(workingDirectory, INSTRUCTIONS_FILE);
  const result = await readContainedFile(
    canonicalWorkingDirectory,
    file,
    MANIFEST_LIMITS.maxInstructionsLength * 4,
  );
  if (result.kind === 'missing') return null;
  if (result.kind === 'invalid') {
    logger.warn(`Ignoring ${file}: ${result.reason}`);
    return null;
  }
  if (result.text.length > MANIFEST_LIMITS.maxInstructionsLength) {
    logger.warn(
      `Ignoring ${file}: it has more than ${MANIFEST_LIMITS.maxInstructionsLength} characters.`,
    );
    return null;
  }
  return result.text;
}
