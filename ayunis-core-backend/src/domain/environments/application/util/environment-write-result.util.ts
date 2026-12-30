import type { UUID } from 'crypto';
import type { EnvironmentWriteResult } from 'src/domain/environments/application/ports/environments.repository.port';
import {
  EnvironmentNameTakenError,
  EnvironmentNotFoundError,
  EnvironmentTeamNotFoundError,
} from 'src/domain/environments/application/environments.errors';
import type { Environment } from 'src/domain/environments/domain/environment.entity';

export function environmentOrThrow(
  result: EnvironmentWriteResult,
  environmentId: UUID,
): Environment {
  switch (result.status) {
    case 'ok':
      return result.environment;
    case 'not_found':
      throw new EnvironmentNotFoundError(environmentId);
    case 'name_taken':
      throw new EnvironmentNameTakenError();
    case 'team_not_found':
      throw new EnvironmentTeamNotFoundError();
  }
}
