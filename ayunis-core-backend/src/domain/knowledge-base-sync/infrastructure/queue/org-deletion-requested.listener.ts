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
import { KNOWLEDGE_BASE_SYNC_QUEUE } from './knowledge-base-sync.constants';

/**
 * Refuses an organisation's deletion while one of its synced files is
 * processed, and removes its sync jobs once the deletion committed.
 */
@Injectable()
export class OrgSyncDeletionListener {
  constructor(
    @InjectQueue(KNOWLEDGE_BASE_SYNC_QUEUE) private readonly queue: Queue,
  ) {}

  @OnEvent(OrgDeletionRequestedEvent.EVENT_NAME, { suppressErrors: false })
  async handle(event: OrgDeletionRequestedEvent): Promise<void> {
    if (await hasActiveOrgJob([this.queue], event.orgId))
      throw new OrgProcessingActiveError();
    event.deferCleanup('purge sync jobs', () =>
      removeOrgJobs([this.queue], event.orgId),
    );
  }
}
