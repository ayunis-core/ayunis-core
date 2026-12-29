import { Injectable } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { sha256Hex } from 'src/common/util/sha256.util';
import { Environment } from 'src/domain/environments/domain/environment.entity';
import type { SetupTokenChange } from 'src/domain/environments/application/ports/environments.repository.port';

export interface IssuedSetupToken extends SetupTokenChange {
  /** Shown to the admin once; only the hash is stored. */
  plaintext: string;
}

@Injectable()
export class EnvironmentSetupTokenFactory {
  issue(now: Date = new Date()): IssuedSetupToken {
    const plaintext = randomBytes(32).toString('base64url');
    return {
      plaintext,
      hash: sha256Hex(plaintext),
      expiresAt: new Date(now.getTime() + Environment.SETUP_TOKEN_TTL_MS),
    };
  }
}
