import { TeamInvalidInputError } from './teams.errors';

export function normalizeTeamName(name: string): string {
  const trimmedName = name.trim();
  if (!trimmedName) {
    throw new TeamInvalidInputError('Team name cannot be empty');
  }
  return trimmedName;
}
