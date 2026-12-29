import type { EnvironmentWithStatus } from 'src/domain/environments/application/models/environment-with-status.model';

export interface EnvironmentWithSetupToken extends EnvironmentWithStatus {
  /** The plaintext token, returned only here. */
  setupToken: string;
}
