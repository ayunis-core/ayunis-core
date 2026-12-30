import type { Environment } from 'src/domain/environments/domain/environment.entity';

export interface EnvironmentWithSetupToken {
  environment: Environment;
  /** The plaintext token, returned only here. */
  setupToken: string;
}
