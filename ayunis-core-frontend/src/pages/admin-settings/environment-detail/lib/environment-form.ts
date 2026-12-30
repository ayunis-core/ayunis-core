import type {
  EnvironmentResponseDto,
  UpdateEnvironmentDto,
} from '@ayunis/api-client';
import type { EnvironmentGeneralFormFields } from '@/pages/admin-settings/environment-detail/model/types';

export function toEnvironmentGeneralFormFields(
  environment: EnvironmentResponseDto,
): EnvironmentGeneralFormFields {
  return {
    name: environment.name,
    description: environment.description ?? '',
    instructions: environment.instructions ?? '',
  };
}

export function toUpdateEnvironmentGeneralDto(
  fields: EnvironmentGeneralFormFields,
): UpdateEnvironmentDto {
  return {
    name: fields.name,
    description: fields.description,
    instructions: fields.instructions,
  };
}
