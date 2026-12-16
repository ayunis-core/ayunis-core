import type { Queue } from 'bullmq';

const BATCH_SIZE = 100;

type RedisClient = Awaited<Queue['client']>;

interface WaitingIds {
  state: string;
  count: (client: RedisClient, key: string) => Promise<number>;
  range: (
    client: RedisClient,
    key: string,
    start: number,
    end: number,
  ) => Promise<string[]>;
}

const LIST: Omit<WaitingIds, 'state'> = {
  count: (client, key) => client.llen(key),
  range: (client, key, start, end) => client.lrange(key, start, end),
};

// Jobs queued with a priority wait in a sorted set, not in the wait list.
const WAITING: WaitingIds[] = [
  { state: 'wait', ...LIST },
  { state: 'paused', ...LIST },
  {
    state: 'prioritized',
    count: (client, key) => client.zcard(key),
    range: (client, key, start, end) => client.zrange(key, start, end),
  },
];

export async function oldestWaitingTimestamp(
  queue: Queue,
): Promise<number | undefined> {
  const client = await queue.client;
  let oldest: number | undefined;
  for (const { state, count: countOf, range } of WAITING) {
    const key = queue.toKey(state);
    const count = await countOf(client, key);
    // Bound the scan to the initial length so concurrent enqueues cannot
    // prolong it indefinitely. Workers can run between every read batch.
    for (let offset = 0; offset < count; offset += BATCH_SIZE) {
      const ids = await range(
        client,
        key,
        offset,
        Math.min(offset + BATCH_SIZE - 1, count - 1),
      );
      if (ids.length === 0) break;
      const timestamp = await oldestInBatch(queue, ids);
      if (timestamp !== undefined)
        oldest = Math.min(oldest ?? timestamp, timestamp);
    }
  }
  return oldest;
}

async function oldestInBatch(
  queue: Queue,
  ids: string[],
): Promise<number | undefined> {
  const client = await queue.client;
  const values = await Promise.all(
    ids.map((id) => client.hget(queue.toKey(id), 'timestamp')),
  );
  let oldest: number | undefined;
  for (const value of values) {
    if (value === null) continue;
    const timestamp = Number(value);
    if (!Number.isFinite(timestamp)) throw new Error('Invalid job timestamp');
    oldest = Math.min(oldest ?? timestamp, timestamp);
  }
  return oldest;
}
