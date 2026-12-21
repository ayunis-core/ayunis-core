import { QueryClient } from '@tanstack/react-query';
import { expect, it } from 'vitest';
import { getThreadsControllerFindOneQueryKey } from '@ayunis/api-client/endpoints';
import type { GetThreadResponseDto } from '@ayunis/api-client/schemas';
import { dropCachedMessages } from './drop-cached-messages';

it('keeps a fetch that was under way from bringing the dropped answer back', async () => {
  const queryKey = getThreadsControllerFindOneQueryKey('thread-1');
  const stored = {
    id: 'thread-1',
    messages: ['u1', 'a1', 'u2', 'a2'].map((id) => ({ id })),
  } as GetThreadResponseDto;
  const client = new QueryClient();
  client.setQueryData(queryKey, stored);
  let answer!: (thread: GetThreadResponseDto) => void;
  const fetching = client
    .query({
      queryKey,
      staleTime: 0,
      queryFn: () =>
        new Promise<GetThreadResponseDto>((resolve) => (answer = resolve)),
    })
    .catch(() => undefined);

  dropCachedMessages(client, 'thread-1', new Set(['a2']));
  answer(stored);
  await fetching;

  expect(
    client
      .getQueryData<GetThreadResponseDto>(queryKey)
      ?.messages.map(({ id }) => id),
  ).toEqual(['u1', 'a1', 'u2']);
});
