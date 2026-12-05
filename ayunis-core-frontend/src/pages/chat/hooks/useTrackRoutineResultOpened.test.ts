import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Thread } from '@/pages/chat/model/openapi';
import { useTrackRoutineResultOpened } from './useTrackRoutineResultOpened';

const { client } = vi.hoisted(() => ({ client: { track: vi.fn() } }));
vi.mock('@/shared/lib/openpanel', () => ({ openPanel: client }));

type TrackedThread = Pick<Thread, 'id' | 'origin'>;

const routineResult: TrackedThread = {
  id: 'routine-thread',
  origin: { kind: 'routine', routineId: 'routine-1' },
};
const chat: TrackedThread = { id: 'chat-thread', origin: { kind: 'chat' } };

beforeEach(() => {
  vi.clearAllMocks();
  client.track.mockResolvedValue(undefined);
});
afterEach(cleanup);

describe('useTrackRoutineResultOpened', () => {
  it('counts a routine result once per page mount, not again on refetch or when reopened', () => {
    const { rerender } = renderHook(
      (thread: TrackedThread) => useTrackRoutineResultOpened(thread),
      { initialProps: routineResult },
    );

    rerender({ ...routineResult });
    rerender(chat);
    rerender(routineResult);

    expect(client.track.mock.calls).toEqual([
      ['routine_result_opened', undefined],
    ]);
  });

  it('does not count a thread that no routine created', () => {
    renderHook(() => useTrackRoutineResultOpened(chat));

    expect(client.track).not.toHaveBeenCalled();
  });
});
