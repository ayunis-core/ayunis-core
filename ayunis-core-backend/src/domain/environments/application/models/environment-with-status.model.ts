import type { Environment } from 'src/domain/environments/domain/environment.entity';

export interface EnvironmentWithStatus {
  environment: Environment;
  /** A runner is connected to this API process now. */
  online: boolean;
}
