import { Test } from '@nestjs/testing';
import { EventEmitterModule, EventEmitter2 } from '@nestjs/event-emitter';
import { getQueueToken } from '@nestjs/bullmq';
import type { Queue } from 'bullmq';
import {
  createOrgJob,
  ORG_ID,
  queueOf,
} from 'src/common/testing/scanned-queue.mock';
import { DeleteOrgUseCase } from 'src/iam/orgs/application/use-cases/delete-org/delete-org.use-case';
import { DeleteOrgCommand } from 'src/iam/orgs/application/use-cases/delete-org/delete-org.command';
import { OrgSyncDeletionListener } from './org-deletion-requested.listener';
import { KNOWLEDGE_BASE_SYNC_QUEUE } from './knowledge-base-sync.constants';

jest.mock('@nestjs-cls/transactional', () => ({
  Transactional:
    () =>
    (
      _target: object,
      _propertyName: string | symbol,
      descriptor: PropertyDescriptor,
    ) =>
      descriptor,
}));

/** Deletes the organisation, with the listener on Nest's event dispatch. */
async function deleteOrg(queue: Queue) {
  const module = await Test.createTestingModule({
    imports: [EventEmitterModule.forRoot()],
    providers: [
      OrgSyncDeletionListener,
      { provide: getQueueToken(KNOWLEDGE_BASE_SYNC_QUEUE), useValue: queue },
    ],
  }).compile();
  await module.init();
  const rows = {
    lockForLifecycleMutation: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn().mockResolvedValue(undefined),
  };
  try {
    const deletion = new DeleteOrgUseCase(
      rows as never,
      module.get(EventEmitter2),
    ).execute(new DeleteOrgCommand(ORG_ID, 'confirm', true));
    return {
      rows,
      deleted: await deletion.then(
        () => null,
        (e: unknown) => e,
      ),
    };
  } finally {
    await module.close();
  }
}

it('rejects deletion while a synced file of the organisation is processed', async () => {
  const running = createOrgJob('synced-running', ORG_ID, true);

  const { rows, deleted } = await deleteOrg(queueOf(running));

  expect(deleted).toMatchObject({ code: 'ORG_PROCESSING_ACTIVE' });
  expect(rows.delete).not.toHaveBeenCalled();
  expect(running.remove).not.toHaveBeenCalled();
});

it("removes the organisation's queued sync jobs once its rows are deleted", async () => {
  const queued = createOrgJob('synced-queued');
  const otherOrg = createOrgJob('other-org', 'other');

  const { rows, deleted } = await deleteOrg(queueOf(queued, otherOrg));

  expect(deleted).toBeNull();
  expect(rows.delete).toHaveBeenCalled();
  expect(queued.remove).toHaveBeenCalledTimes(1);
  expect(otherOrg.remove).not.toHaveBeenCalled();
});
