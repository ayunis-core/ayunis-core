import { useSuperAdminOparlSystemsControllerList } from '@/shared/api';

export function useOparlSystems() {
  const { data, isLoading, isError, refetch } =
    useSuperAdminOparlSystemsControllerList();
  return { systems: data ?? [], isLoading, isError, refetch };
}
