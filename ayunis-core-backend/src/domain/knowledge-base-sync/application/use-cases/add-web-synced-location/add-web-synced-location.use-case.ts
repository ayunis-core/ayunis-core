import { Injectable, Logger } from '@nestjs/common';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { ContextService } from 'src/common/context/services/context.service';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { AssertCrawlDomainAccessCommand } from 'src/domain/crawl-domain-grants/application/use-cases/assert-crawl-domain-access/assert-crawl-domain-access.command';
import { AssertCrawlDomainAccessUseCase } from 'src/domain/crawl-domain-grants/application/use-cases/assert-crawl-domain-access/assert-crawl-domain-access.use-case';
import { AssertKnowledgeBaseWriteAccessQuery } from 'src/domain/knowledge-bases/application/use-cases/assert-knowledge-base-write-access/assert-knowledge-base-write-access.query';
import { AssertKnowledgeBaseWriteAccessUseCase } from 'src/domain/knowledge-bases/application/use-cases/assert-knowledge-base-write-access/assert-knowledge-base-write-access.use-case';
import { UnexpectedKnowledgeBaseSyncError } from 'src/domain/knowledge-base-sync/application/knowledge-base-sync.errors';
import { SyncedLocationRegistrar } from 'src/domain/knowledge-base-sync/application/services/synced-location-registrar.service';
import { webSyncTarget } from 'src/domain/knowledge-base-sync/domain/web-sync-target';
import { WebSyncedLocation } from 'src/domain/knowledge-base-sync/domain/web-synced-location.entity';
import { EnsureCreditsAvailableQuery } from 'src/iam/quotas/application/use-cases/ensure-credits-available/ensure-credits-available.query';
import { EnsureCreditsAvailableUseCase } from 'src/iam/quotas/application/use-cases/ensure-credits-available/ensure-credits-available.use-case';
import { AddWebSyncedLocationCommand } from './add-web-synced-location.command';

/**
 * Adds a website to a knowledge base the current user may change, as a
 * location without a connection, and queues its first sync, which crawls
 * it. The URL is held to the rules of URL sources: an http(s) URL with a
 * public host name, and a host bound to another organization by a
 * crawl-domain grant is refused (404). While the organization's credits or
 * the user's credit limit are exhausted, no website is added.
 */
@Injectable()
export class AddWebSyncedLocationUseCase {
  private readonly logger = new Logger(AddWebSyncedLocationUseCase.name);

  constructor(
    private readonly writeAccess: AssertKnowledgeBaseWriteAccessUseCase,
    private readonly assertCrawlDomainAccess: AssertCrawlDomainAccessUseCase,
    private readonly ensureCreditsAvailable: EnsureCreditsAvailableUseCase,
    private readonly context: ContextService,
    private readonly registrar: SyncedLocationRegistrar,
  ) {}

  @HandleUnexpectedErrors(UnexpectedKnowledgeBaseSyncError)
  async execute(
    command: AddWebSyncedLocationCommand,
  ): Promise<WebSyncedLocation> {
    this.logger.log(
      { knowledgeBaseId: command.knowledgeBaseId, depth: command.depth },
      'execute',
    );
    const target = webSyncTarget(command.url, command.depth);
    const knowledgeBase = await this.writeAccess.execute(
      new AssertKnowledgeBaseWriteAccessQuery(command.knowledgeBaseId),
    );
    await this.assertCrawlDomainAccess.execute(
      new AssertCrawlDomainAccessCommand(target.location, knowledgeBase.orgId),
    );
    const { userId } = getRequiredUserContext(this.context);
    await this.ensureCreditsAvailable.execute(
      new EnsureCreditsAvailableQuery({ orgId: knowledgeBase.orgId, userId }),
    );
    return this.registrar.register(
      new WebSyncedLocation({
        orgId: knowledgeBase.orgId,
        knowledgeBaseId: knowledgeBase.id,
        ...target,
      }),
    );
  }
}
