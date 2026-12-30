import type { Environment } from 'src/domain/environments/domain/environment.entity';
import type { EnvironmentWithSetupToken } from 'src/domain/environments/application/models/environment-with-setup-token.model';
import type {
  EnvironmentResponseDto,
  EnvironmentWithSetupTokenResponseDto,
} from 'src/domain/environments/presenters/http/dtos/environment-response.dto';

export function toEnvironmentResponseDto(
  environment: Environment,
  now: Date = new Date(),
): EnvironmentResponseDto {
  return {
    id: environment.id,
    name: environment.name,
    description: environment.description,
    instructions: environment.instructions,
    assignments: {
      organization: environment.assignments.organization,
      teamIds: [...environment.assignments.teamIds],
    },
    setupTokenStatus: environment.setupTokenStatus(now),
    setupTokenExpiresAt: environment.setupTokenExpiresAt?.toISOString() ?? null,
    lastSeenAt: environment.lastSeenAt?.toISOString() ?? null,
    createdAt: environment.createdAt.toISOString(),
    updatedAt: environment.updatedAt.toISOString(),
  };
}

export function toEnvironmentWithSetupTokenResponseDto({
  environment,
  setupToken,
}: EnvironmentWithSetupToken): EnvironmentWithSetupTokenResponseDto {
  return { environment: toEnvironmentResponseDto(environment), setupToken };
}
