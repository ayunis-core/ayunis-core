import type { Job, Queue } from 'bullmq';

const JOB_PAGE_SIZE = 100;
const LOCKED_JOB_RETRIES = 20;
const LOCKED_JOB_RETRY_DELAY_MS = 50;
type OrgJob = Job<{ orgId?: string }>;

/**
 * Whether one of the organisation's jobs is running on the queues, for an
 * organisation deletion's preflight. Jobs are found by their `orgId`.
 */
export async function hasActiveOrgJob(
  queues: Queue[],
  orgId: string,
): Promise<boolean> {
  for (const queue of queues) {
    for await (const page of scanJobPages(queue)) {
      const owned = page.filter((job) => job.data.orgId === orgId);
      if ((await Promise.all(owned.map((job) => job.isActive()))).some(Boolean))
        return true;
    }
  }
  return false;
}

/**
 * Removes the organisation's jobs from the queues, also those retained after
 * completing or failing, once its deletion committed. A job that started
 * meanwhile is retried until its lock is released.
 */
export async function removeOrgJobs(
  queues: Queue[],
  orgId: string,
): Promise<void> {
  const jobs = await findJobs(queues, orgId);
  for (let start = 0; start < jobs.length; start += JOB_PAGE_SIZE) {
    await Promise.all(
      jobs.slice(start, start + JOB_PAGE_SIZE).map((job) => removeJob(job)),
    );
  }
}

async function findJobs(queues: Queue[], orgId: string): Promise<OrgJob[]> {
  const jobs = await Promise.all(
    queues.map(async (queue) => {
      const owned = new Map<string, OrgJob>();
      for await (const page of scanJobPages(queue)) {
        for (const job of page) {
          if (job.data.orgId === orgId && job.id) owned.set(job.id, job);
        }
      }
      return [...owned.values()];
    }),
  );
  return jobs.flat();
}

async function* scanJobPages(queue: Queue): AsyncGenerator<OrgJob[]> {
  const client = await queue.client;
  let cursor = '0';
  do {
    const [nextCursor, keys] = await client.scan(cursor, {
      MATCH: `${queue.qualifiedName}:*`,
      COUNT: JOB_PAGE_SIZE,
    });
    cursor = nextCursor;
    const jobIds = jobIdsOf(queue, keys);
    for (let start = 0; start < jobIds.length; start += JOB_PAGE_SIZE) {
      const jobs = await Promise.all(
        jobIds
          .slice(start, start + JOB_PAGE_SIZE)
          .map((jobId) => queue.getJob(jobId) as Promise<OrgJob | undefined>),
      );
      yield jobs.filter((job): job is OrgJob => job !== undefined);
    }
  } while (cursor !== '0');
}

function jobIdsOf(queue: Queue, keys: string[]): string[] {
  const prefix = `${queue.qualifiedName}:`;
  const infrastructureKeys = new Set(Object.values(queue.keys));
  return [
    ...new Set(
      keys.flatMap((key) => {
        if (infrastructureKeys.has(key)) return [];
        const suffix = key.slice(prefix.length);
        return suffix && !suffix.includes(':') ? [suffix] : [];
      }),
    ),
  ];
}

async function removeJob(job: OrgJob): Promise<void> {
  let retriedAfterCompletion = false;
  for (let attempt = 0; attempt <= LOCKED_JOB_RETRIES; attempt += 1) {
    try {
      await job.remove();
      return;
    } catch (error) {
      if (attempt === LOCKED_JOB_RETRIES) {
        throw error;
      }
      if (!(await job.isActive())) {
        if (retriedAfterCompletion) throw error;
        retriedAfterCompletion = true;
        continue;
      }
      await new Promise((resolve) =>
        setTimeout(resolve, LOCKED_JOB_RETRY_DELAY_MS),
      );
    }
  }
}
