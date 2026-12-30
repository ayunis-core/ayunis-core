import { constants } from 'node:fs';
import fs from 'node:fs/promises';

import { describeError } from '@/log';
import { isWithin } from '@/paths';

export type ContainedFile =
  | { readonly kind: 'missing' }
  | { readonly kind: 'text'; readonly text: string; readonly canonical: string }
  | { readonly kind: 'invalid'; readonly reason: string };

/**
 * Reads a UTF-8 text file only when it resolves inside `canonicalRoot`. The
 * runner can read its own credential; a symbolic link placed in the working
 * directory (for example by a command) must not make it read anything
 * outside and pass it on as instructions or skills.
 */
export async function readContainedFile(
  canonicalRoot: string,
  file: string,
  maxBytes: number,
): Promise<ContainedFile> {
  let canonical: string;
  try {
    canonical = await fs.realpath(file);
  } catch (error) {
    if (isMissing(error)) return { kind: 'missing' };
    return { kind: 'invalid', reason: describeError(error) };
  }
  if (!isWithin(canonicalRoot, canonical)) {
    return {
      kind: 'invalid',
      reason: 'It is a symbolic link to a location outside its directory.',
    };
  }
  try {
    const content = await readText(canonical, maxBytes);
    return content.kind === 'text' ? { ...content, canonical } : content;
  } catch (error) {
    return { kind: 'invalid', reason: describeError(error) };
  }
}

async function readText(
  path: string,
  maxBytes: number,
): Promise<
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'invalid'; readonly reason: string }
> {
  // Without blocking: a FIFO, which a command may leave here, would
  // otherwise wait for a writer forever. It is refused below.
  const handle = await fs.open(
    path,
    constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
  );
  try {
    const stats = await handle.stat();
    if (!stats.isFile()) {
      return { kind: 'invalid', reason: 'It is not a regular file.' };
    }
    if (stats.size > maxBytes) {
      return {
        kind: 'invalid',
        reason: `It is larger than ${maxBytes} bytes.`,
      };
    }
    const bytes = await handle.readFile();
    try {
      return {
        kind: 'text',
        text: new TextDecoder('utf-8', { fatal: true }).decode(bytes),
      };
    } catch {
      return { kind: 'invalid', reason: 'It is not valid UTF-8 text.' };
    }
  } finally {
    await handle.close();
  }
}

function isMissing(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error.code === 'ENOENT' || error.code === 'ENOTDIR')
  );
}
