import type { EnvironmentManifest } from '@ayunis/environment-protocol';
import type { RunnerCredential } from 'src/domain/environments/application/models/runner-credential.model';

export class OpenEnvironmentSessionCommand {
  constructor(
    readonly runner: RunnerCredential,
    readonly manifest: EnvironmentManifest,
  ) {}
}
