import { randomUUID } from 'crypto';
import { Thread } from 'src/domain/threads/domain/thread.entity';
import { ThreadMapper } from './thread.mapper';

describe('ThreadMapper', () => {
  it('leaves the loaded capability ids out of a saved record, so saving a stale thread keeps ids loaded since', () => {
    const mapper = new ThreadMapper(
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    const thread = new Thread({
      userId: randomUUID(),
      messages: [],
      loadedCapabilityIds: ['routine_management'],
    });

    expect(mapper.toRecord(thread).loadedCapabilityIds).toBeUndefined();
  });
});
