import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { OrgDeletionRequestedEvent } from 'src/iam/orgs/application/events/org-deletion-requested.event';
import { AnonymiseOrgUsageUseCase } from 'src/domain/usage/application/use-cases/anonymise-org-usage/anonymise-org-usage.use-case';
import { AnonymiseOrgUsageCommand } from 'src/domain/usage/application/use-cases/anonymise-org-usage/anonymise-org-usage.command';

/**
 * Anonymises the organization's usage inside the deletion's transaction, so
 * both commit or roll back together. Runs before the row delete, which the
 * usage foreign key (`ON DELETE RESTRICT`) would otherwise block.
 */
@Injectable()
export class UsageOrgDeletionRequestedListener {
  constructor(private readonly anonymiseOrgUsage: AnonymiseOrgUsageUseCase) {}

  @OnEvent(OrgDeletionRequestedEvent.EVENT_NAME, { suppressErrors: false })
  async handle(event: OrgDeletionRequestedEvent): Promise<void> {
    await this.anonymiseOrgUsage.execute(
      new AnonymiseOrgUsageCommand(event.orgId),
    );
  }
}
