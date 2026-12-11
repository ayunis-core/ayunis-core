import type { TeamResponseDto } from '@/shared/api/schemas';

export type Team = TeamResponseDto;

export interface CreateTeamFormData {
  name: string;
}

export interface UpdateTeamFormData {
  name: string;
}
