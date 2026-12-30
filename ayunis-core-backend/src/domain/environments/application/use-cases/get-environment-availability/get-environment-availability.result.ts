import type { Environment } from 'src/domain/environments/domain/environment.entity';

/**
 * `disabled`: remote environments are off for the organization.
 * `not_accessible`: the user may not use the environment, or it doesn't exist.
 * `offline` / `online`: the user may use it, and whether a runner is connected
 * to this API process now.
 */
export type EnvironmentAvailability =
  | { status: 'disabled' }
  | { status: 'not_accessible' }
  | { status: 'offline'; environment: Environment }
  | { status: 'online'; environment: Environment };
