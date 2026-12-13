import type { Queue } from 'bullmq';

export const ORG_ID = '11111111-1111-1111-1111-111111111111';

export function createOrgJob(id: string, jobOrgId = ORG_ID, active = false) {
  return {
    id,
    data: { orgId: jobOrgId },
    remove: jest.fn().mockResolvedValue(undefined),
    isActive: jest.fn().mockResolvedValue(active),
  };
}

export type OrgJobMock = ReturnType<typeof createOrgJob>;

/** A queue whose Redis `SCAN` returns the given key pages, one per cursor. */
export function scannedQueue(pages: string[][], jobs: Map<string, OrgJobMock>) {
  const scan = jest.fn().mockImplementation((cursor: string) => {
    const index = Number(cursor);
    const nextCursor = index + 1 < pages.length ? String(index + 1) : '0';
    return Promise.resolve([nextCursor, pages[index] ?? []]);
  });
  const getJobs = jest.fn().mockResolvedValue([]);
  const queue = {
    qualifiedName: 'bull:test',
    keys: {
      active: 'bull:test:active',
      wait: 'bull:test:wait',
    },
    client: Promise.resolve({ scan }),
    getJob: jest
      .fn()
      .mockImplementation((jobId: string) => Promise.resolve(jobs.get(jobId))),
    getJobs,
  } as unknown as Queue;
  return { getJobs, queue, scan };
}

export function jobKey(job: OrgJobMock): string {
  return `bull:test:${job.id}`;
}

export function queueOf(...jobs: OrgJobMock[]): Queue {
  return scannedQueue(
    [jobs.map(jobKey)],
    new Map(jobs.map((job) => [job.id, job])),
  ).queue;
}
