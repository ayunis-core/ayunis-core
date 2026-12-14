import { Test } from '@nestjs/testing';
import { EventEmitterModule, EventEmitter2 } from '@nestjs/event-emitter';
import { getQueueToken } from '@nestjs/bullmq';
import {
  createOrgJob,
  ORG_ID,
  queueOf,
} from 'src/common/testing/scanned-queue.mock';
import { DeleteOrgUseCase } from 'src/iam/orgs/application/use-cases/delete-org/delete-org.use-case';
import { DeleteOrgCommand } from 'src/iam/orgs/application/use-cases/delete-org/delete-org.command';
import { OrgProcessingDeletionListener } from './org-deletion-requested.listener';
import { DOCUMENT_PROCESSING_QUEUE } from './document-processing.constants';
import { DATA_SOURCE_PROCESSING_QUEUE } from './data-source-processing.constants';
import { URL_CRAWL_QUEUE } from './url-crawl.constants';
import { SOURCE_REINDEX_QUEUE } from './source-reindex.constants';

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

it('rejects active processing through Nest event dispatch before deleting any rows', async () => {
  const queue = queueOf(createOrgJob('target-active', ORG_ID, true));
  const module = await Test.createTestingModule({
    imports: [EventEmitterModule.forRoot()],
    providers: [
      OrgProcessingDeletionListener,
      ...[
        DOCUMENT_PROCESSING_QUEUE,
        DATA_SOURCE_PROCESSING_QUEUE,
        URL_CRAWL_QUEUE,
        SOURCE_REINDEX_QUEUE,
      ].map((name) => ({ provide: getQueueToken(name), useValue: queue })),
    ],
  }).compile();
  await module.init();
  try {
    const rows = {
      lockForLifecycleMutation: jest.fn().mockResolvedValue(undefined),
      delete: jest.fn(),
    };
    const deletion = new DeleteOrgUseCase(
      rows as never,
      module.get(EventEmitter2),
    );
    await expect(
      deletion.execute(new DeleteOrgCommand(ORG_ID, 'confirm', true)),
    ).rejects.toMatchObject({ code: 'ORG_PROCESSING_ACTIVE' });
    expect(rows.delete).not.toHaveBeenCalled();
  } finally {
    await module.close();
  }
});
