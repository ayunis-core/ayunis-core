import type {
  EnvironmentResponseDto,
  UpdateEnvironmentDto,
} from '@ayunis/api-client';
import type { EnvironmentFormFields } from '@/pages/admin-settings/environment-detail/model/types';

export function toEnvironmentFormFields(
  environment: EnvironmentResponseDto,
): EnvironmentFormFields {
  return {
    name: environment.name,
    description: environment.description ?? '',
    instructions: environment.instructions ?? '',
    organization: environment.assignments.organization,
    teamIds: environment.assignments.teamIds,
  };
}

export function toUpdateEnvironmentDto(
  fields: EnvironmentFormFields,
): UpdateEnvironmentDto {
  return {
    name: fields.name,
    description: fields.description,
    instructions: fields.instructions,
    assignments: {
      organization: fields.organization,
      teamIds: fields.teamIds,
    },
  };
}
