import type { EnvironmentTool } from 'src/domain/environments/application/models/environment-tool.model';
import type { Environment } from 'src/domain/environments/domain/environment.entity';

/**
 * `not_accessible`: the user may not use the environment (no longer).
 * `offline`: the user may use it, but its runner is offline or didn't list
 * its tools in time.
 */
export type GetEnvironmentToolsResult =
  | { status: 'not_accessible' }
  | { status: 'offline'; environment: Environment }
  | { status: 'online'; environment: Environment; tools: EnvironmentTool[] };
