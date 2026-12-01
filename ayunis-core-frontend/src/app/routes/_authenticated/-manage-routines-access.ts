import type { QueryClient } from '@tanstack/react-query';
import { createAuthorization } from '@/features/permissions';
import { getMyPermissionsControllerGetMineQueryOptions } from '@ayunis/api-client/endpoints';
import type { MeResponseDto } from '@ayunis/api-client/schemas';

export async function canManageRoutines(
  queryClient: QueryClient,
  user: MeResponseDto,
): Promise<boolean> {
  // An admin may have changed the grant in another session since the
  // permissions were cached.
  const { permissions } = await queryClient.query({
    ...getMyPermissionsControllerGetMineQueryOptions(),
    staleTime: 0,
  });
  return createAuthorization(user.role, permissions).can('manage_routines');
}
