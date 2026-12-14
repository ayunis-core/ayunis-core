import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { OnEvent } from '@nestjs/event-emitter';
import { Queue } from 'bullmq';
import {
  hasActiveOrgJob,
  removeOrgJobs,
} from 'src/common/queue/org-jobs.helpers';
import { OrgDeletionRequestedEvent } from 'src/iam/orgs/application/events/org-deletion-requested.event';
import { OrgProcessingActiveError } from 'src/iam/orgs/application/orgs.errors';
import { DOCUMENT_PROCESSING_QUEUE } from './document-processing.constants';
import { DATA_SOURCE_PROCESSING_QUEUE } from './data-source-processing.constants';
import { URL_CRAWL_QUEUE } from './url-crawl.constants';
import { SOURCE_REINDEX_QUEUE } from './source-reindex.constants';

@Injectable()
export class OrgProcessingDeletionListener {
  constructor(
    @InjectQueue(DOCUMENT_PROCESSING_QUEUE) private readonly documents: Queue,
    @InjectQueue(DATA_SOURCE_PROCESSING_QUEUE)
    private readonly dataSources: Queue,
    @InjectQueue(URL_CRAWL_QUEUE) private readonly urls: Queue,
    @InjectQueue(SOURCE_REINDEX_QUEUE) private readonly reindexes: Queue,
  ) {}

  @OnEvent(OrgDeletionRequestedEvent.EVENT_NAME, { suppressErrors: false })
  async handle(event: OrgDeletionRequestedEvent): Promise<void> {
    if (await hasActiveOrgJob(this.queues, event.orgId))
      throw new OrgProcessingActiveError();
    event.deferCleanup('purge processing jobs', () =>
      removeOrgJobs(this.queues, event.orgId),
    );
  }

  private get queues(): Queue[] {
    return [this.documents, this.dataSources, this.urls, this.reindexes];
  }
}
