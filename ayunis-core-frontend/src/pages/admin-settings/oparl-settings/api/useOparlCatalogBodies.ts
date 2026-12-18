import { useOparlBodiesControllerList } from '@/shared/api';

export function useOparlCatalogBodies() {
  const { data, isLoading, isError, refetch } = useOparlBodiesControllerList();
  return { bodies: data ?? [], isLoading, isError, refetch };
}
