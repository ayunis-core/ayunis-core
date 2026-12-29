import { Injectable } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { sha256Hex } from 'src/common/util/sha256.util';

export interface IssuedCredential {
  /** Handed to the runner once; only the hash is stored. */
  plaintext: string;
  hash: string;
}

@Injectable()
export class EnvironmentCredentialFactory {
  issue(): IssuedCredential {
    const plaintext = randomBytes(32).toString('base64url');
    return { plaintext, hash: sha256Hex(plaintext) };
  }
}
