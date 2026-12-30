import { randomUUID } from 'crypto';
import type { FileSource } from 'src/domain/sources/domain/sources/text-source.entity';
import { Thread } from './thread.entity';
import { ThreadCompaction } from './thread-compaction.entity';
import { SourceAssignment } from './thread-source-assignment.entity';
import { ThreadsConstants } from './threads.constants';
import { ThreadSourceLimitExceededError } from './threads.errors';

function threadWithSources(count: number): Thread {
  return new Thread({
    userId: randomUUID(),
    messages: [],
    sourceAssignments: Array.from(
      { length: count },
      () =>
        new SourceAssignment({ source: { id: randomUUID() } as FileSource }),
    ),
  });
}

describe('Thread', () => {
  it('can be filled up to the source limit but not beyond it', () => {
    const thread = threadWithSources(ThreadsConstants.MAX_SOURCES - 2);

    expect(() => thread.assertCanAddSources(2)).not.toThrow();
    expect(() => thread.assertCanAddSources(3)).toThrow(
      ThreadSourceLimitExceededError,
    );
  });

  it('keeps everything else when it gets its compaction', () => {
    const thread = new Thread({
      ...threadWithSources(1),
      isAnonymous: true,
      contextTokens: 9_000,
      environmentId: randomUUID(),
      loadedCapabilityIds: ['charts'],
    });
    const compaction = new ThreadCompaction({
      threadId: thread.id,
      summary: 'Der Bauausschuss tagt am Donnerstag.',
      lastCompactedMessageId: randomUUID(),
    });

    expect(thread.withCompaction(compaction)).toEqual({
      ...thread,
      compaction,
    });
  });
});
