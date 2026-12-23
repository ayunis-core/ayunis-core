import { useQuery } from '@tanstack/react-query';
import type { ChatSessionClient } from './chat-client';
import { useChatClient } from './chat-client-context';

type SessionData<Name extends keyof ChatSessionClient> = Awaited<
  ReturnType<ChatSessionClient[Name]>
>;

export function useSessionData<Name extends keyof ChatSessionClient>(
  name: Name,
  options: {
    readonly enabled?: boolean;
    readonly staleTime?: number;
    readonly retry?: boolean;
    readonly refetchOnMount?: boolean | 'always';
  } = {},
) {
  const client = useChatClient();
  return useQuery({
    ...options,
    queryKey: client.keys[name](),
    queryFn: ({ signal }) =>
      client.session[name](signal) as Promise<SessionData<Name>>,
  });
}
