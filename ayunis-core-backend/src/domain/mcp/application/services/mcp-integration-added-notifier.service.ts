import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { ContextService } from 'src/common/context/services/context.service';
import { escapeMarkdown } from 'src/common/util/markdown.util';
import { NotifyUsersCommand } from 'src/domain/notifications/application/use-cases/notify-users/notify-users.command';
import { NotifyUsersUseCase } from 'src/domain/notifications/application/use-cases/notify-users/notify-users.use-case';
import { NotificationSubject } from 'src/domain/notifications/domain/notification-subject.enum';
import type { McpIntegration } from 'src/domain/mcp/domain/mcp-integration.entity';
import { SchemaConfiguredMcpIntegration } from 'src/domain/mcp/domain/integrations/schema-configured-mcp-integration.entity';
import { FindAllUserIdsByOrgIdQuery } from 'src/iam/users/application/use-cases/find-all-user-ids-by-org-id/find-all-user-ids-by-org-id.query';
import { FindAllUserIdsByOrgIdUseCase } from 'src/iam/users/application/use-cases/find-all-user-ids-by-org-id/find-all-user-ids-by-org-id.use-case';

/**
 * Tells the organization's users in their inbox that an integration was added
 * which each of them has to set up, with their own credentials or sign-in.
 * Integrations that work without that tell nobody.
 */
@Injectable()
export class McpIntegrationAddedNotifier {
  private readonly logger = new Logger(McpIntegrationAddedNotifier.name);

  constructor(
    private readonly findOrgUserIds: FindAllUserIdsByOrgIdUseCase,
    private readonly notifyUsersUseCase: NotifyUsersUseCase,
    private readonly contextService: ContextService,
  ) {}

  /**
   * Best effort: the integration is already added, so a notification that
   * cannot be sent must not fail the request.
   */
  async notify(integration: McpIntegration): Promise<void> {
    if (
      !(integration instanceof SchemaConfiguredMcpIntegration) ||
      !integration.requiresUserAuthorization
    ) {
      return;
    }
    try {
      await this.send(integration);
    } catch (error) {
      this.logger.error(
        { integrationId: integration.id, err: error as Error },
        'Could not notify the users about the added integration',
      );
    }
  }

  private async send(
    integration: SchemaConfiguredMcpIntegration,
  ): Promise<void> {
    const { userId, orgId } = getRequiredUserContext(this.contextService);
    const orgUserIds: UUID[] = await this.findOrgUserIds.execute(
      new FindAllUserIdsByOrgIdQuery(orgId),
    );
    const userIds = orgUserIds.filter((id) => id !== userId);
    if (userIds.length === 0) return;
    // German, like the other texts the backend writes to users. The name stays
    // out of the headline because integration names may be longer than one.
    await this.notifyUsersUseCase.execute(
      new NotifyUsersCommand({
        userIds,
        orgId,
        subject: {
          kind: NotificationSubject.INTEGRATION,
          mcpIntegrationId: integration.id,
        },
        headline: 'Neue Integration für Sie verfügbar',
        subheadline: integration.name,
        body: `Ihre Organisation hat die Integration „${escapeMarkdown(integration.name)}“ hinzugefügt. Aktivieren Sie sie in Ihren Kontoeinstellungen.`,
      }),
    );
  }
}
