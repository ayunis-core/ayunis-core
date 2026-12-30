import { useTeamsControllerListTeams } from '@ayunis/api-client';

export function useEnvironmentTeams() {
  const {
    data: teams = [],
    isLoading,
    isError,
  } = useTeamsControllerListTeams();
  return { teams, isLoading, isError };
}
