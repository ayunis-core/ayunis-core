import { createHash, randomBytes } from 'node:crypto';
import { constants } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';

import { z } from 'zod';

import { FatalError } from '@/fatal-error';
import { describeError } from '@/log';

const CREDENTIAL_FILE = 'credential.json';

const storedCredentialSchema = z.object({
  environmentId: z.string().min(1),
  credential: z.string().min(1),
  /**
   * SHA-256 of the setup token this credential was exchanged for. A setup
   * token in the environment that differs from it is new and registers again;
   * the same one is skipped, since it was used up.
   */
  setupTokenHash: z.string().min(1),
});

export type StoredCredential = z.infer<typeof storedCredentialSchema>;

export function hashSetupToken(setupToken: string): string {
  return createHash('sha256').update(setupToken).digest('hex');
}

/**
 * The runner's credential in the state directory, readable only by the
 * runner's own user (mode 0600 in a 0700 directory).
 */
export class CredentialStore {
  readonly path: string;

  constructor(private readonly stateDirectory: string) {
    this.path = path.join(stateDirectory, CREDENTIAL_FILE);
  }

  async load(): Promise<StoredCredential | undefined> {
    let text: string;
    try {
      const handle = await fs.open(
        this.path,
        constants.O_RDONLY | constants.O_NOFOLLOW,
      );
      try {
        text = await handle.readFile('utf8');
      } finally {
        await handle.close();
      }
    } catch (error) {
      if (errorCode(error) === 'ENOENT') return undefined;
      throw new FatalError(
        `Can't read the stored credential ${this.path}: ${describeError(error)}`,
      );
    }
    const parsed = storedCredentialSchema.safeParse(safeJson(text));
    if (!parsed.success) {
      throw new FatalError(
        `The stored credential ${this.path} is damaged. Delete it and restart the runner with a new setup token.`,
      );
    }
    return parsed.data;
  }

  /** Replaces the stored credential atomically, so a crash never loses it half-written. */
  async save(credential: StoredCredential): Promise<void> {
    const temporary = path.join(
      this.stateDirectory,
      `.${CREDENTIAL_FILE}.${randomBytes(6).toString('hex')}`,
    );
    try {
      const handle = await fs.open(
        temporary,
        constants.O_WRONLY |
          constants.O_CREAT |
          constants.O_EXCL |
          constants.O_NOFOLLOW,
        0o600,
      );
      try {
        await handle.writeFile(JSON.stringify(credential));
        await handle.sync();
      } finally {
        await handle.close();
      }
      await fs.rename(temporary, this.path);
      await syncDirectory(this.stateDirectory);
    } catch (error) {
      await fs.rm(temporary, { force: true });
      throw new FatalError(
        `Can't store the credential in ${this.stateDirectory}: ${describeError(error)}. The setup token is used up; generate a new one after fixing the state directory.`,
      );
    }
  }
}

async function syncDirectory(directory: string): Promise<void> {
  const handle = await fs.open(directory, constants.O_RDONLY);
  try {
    await handle.sync();
  } finally {
    await handle.close();
  }
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function errorCode(error: unknown): unknown {
  return typeof error === 'object' && error !== null && 'code' in error
    ? error.code
    : undefined;
}
