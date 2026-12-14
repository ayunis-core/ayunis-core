import {
  createOrgJob,
  jobKey,
  ORG_ID,
  queueOf,
  scannedQueue,
} from 'src/common/testing/scanned-queue.mock';
import { hasActiveOrgJob, removeOrgJobs } from './org-jobs.helpers';

it('scans stable key pages and removes only retained target payloads', async () => {
  const owned = createOrgJob('owned');
  const other = Array.from({ length: 101 }, (_, index) =>
    createOrgJob(`other-${index}`, 'other'),
  );
  const jobs = new Map([owned, ...other].map((job) => [job.id, job]));
  const firstPage = other.slice(0, 100).map(jobKey);
  const { queue, scan } = scannedQueue(
    [
      ['bull:test:active', 'bull:test:owned:logs', ...firstPage],
      [jobKey(owned), jobKey(other[100])],
      [jobKey(owned)],
    ],
    jobs,
  );
  await expect(hasActiveOrgJob([queue, queueOf()], ORG_ID)).resolves.toBe(
    false,
  );
  expect(owned.remove).not.toHaveBeenCalled();
  await removeOrgJobs([queue, queueOf()], ORG_ID);
  expect(owned.remove).toHaveBeenCalledTimes(1);
  expect(other.every((job) => job.remove.mock.calls.length === 0)).toBe(true);
  expect(scan).toHaveBeenCalledWith('0', expect.any(Object));
  expect(scan).toHaveBeenCalledWith('1', expect.any(Object));
  expect(scan).toHaveBeenCalledWith('2', expect.any(Object));
  expect(scan.mock.invocationCallOrder.at(-1)).toBeLessThan(
    owned.remove.mock.invocationCallOrder[0],
  );
});

it('finds an active job after other jobs change state between scan batches', async () => {
  const owned = createOrgJob('owned', ORG_ID, true);
  const other = Array.from({ length: 100 }, (_, index) =>
    createOrgJob(`other-${index}`, 'other'),
  );
  const jobs = new Map([owned, ...other].map((job) => [job.id, job]));
  const { getJobs, queue, scan } = scannedQueue(
    [other.map(jobKey), [jobKey(owned)]],
    jobs,
  );
  await expect(hasActiveOrgJob([queueOf(), queue], ORG_ID)).resolves.toBe(true);
  expect(owned.remove).not.toHaveBeenCalled();
  expect(scan).toHaveBeenCalledWith('1', expect.any(Object));
  expect(getJobs).not.toHaveBeenCalled();
});

it('waits for each removal batch before starting the next one', async () => {
  let releaseFirst!: () => void;
  const firstRemoval = new Promise<void>((resolve) => {
    releaseFirst = resolve;
  });
  const jobs = Array.from({ length: 101 }, (_, index) =>
    createOrgJob(`owned-${index}`),
  );
  jobs[0].remove.mockReturnValueOnce(firstRemoval);
  const queue = scannedQueue(
    [jobs.slice(0, 100).map(jobKey), jobs.slice(100).map(jobKey)],
    new Map(jobs.map((job) => [job.id, job])),
  ).queue;

  const cleanup = removeOrgJobs([queue], ORG_ID);
  await new Promise(setImmediate);

  expect(jobs[99].remove).toHaveBeenCalled();
  expect(jobs[100].remove).not.toHaveBeenCalled();
  releaseFirst();
  await cleanup;
  expect(jobs[100].remove).toHaveBeenCalled();
});

it('retries removal when a job became active after the deletion preflight', async () => {
  const late = createOrgJob('late');
  late.isActive.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  late.remove
    .mockRejectedValueOnce(new Error('Job is locked'))
    .mockResolvedValueOnce(undefined);
  const queue = queueOf(late);
  await expect(hasActiveOrgJob([queue], ORG_ID)).resolves.toBe(false);

  await expect(removeOrgJobs([queue], ORG_ID)).resolves.toBeUndefined();

  expect(late.remove).toHaveBeenCalledTimes(2);
});

it('retries removal when the job completes before its active-state check', async () => {
  const late = createOrgJob('late');
  late.isActive.mockResolvedValue(false);
  late.remove
    .mockRejectedValueOnce(new Error('Job is locked'))
    .mockResolvedValueOnce(undefined);
  const queue = queueOf(late);
  await expect(hasActiveOrgJob([queue], ORG_ID)).resolves.toBe(false);

  await expect(removeOrgJobs([queue], ORG_ID)).resolves.toBeUndefined();

  expect(late.remove).toHaveBeenCalledTimes(2);
});
