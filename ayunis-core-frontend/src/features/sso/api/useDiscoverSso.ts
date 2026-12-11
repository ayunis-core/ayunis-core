import { useCallback } from 'react';
import { useSsoLoginControllerDiscover } from '@/shared/api/endpoints';
import type { SsoDiscoveryResponseDto } from '@/shared/api/schemas';

export function useDiscoverSso() {
  const { mutateAsync, isPending } = useSsoLoginControllerDiscover({
    mutation: { retry: false },
  });

  const discover = useCallback(
    (email: string): Promise<SsoDiscoveryResponseDto> =>
      mutateAsync({ data: { email } }),
    [mutateAsync],
  );

  return { discover, isPending };
}
