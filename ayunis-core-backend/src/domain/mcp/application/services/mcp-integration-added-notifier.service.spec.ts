import { randomUUID } from 'crypto';
import {
  aUserContext,
  createMockContextService,
} from 'src/common/context/testing/context.fixtures';
import type { NotifyUsersUseCase } from 'src/domain/notifications/application/use-cases/notify-users/notify-users.use-case';
import { NotificationSubject } from 'src/domain/notifications/domain/notification-subject.enum';
import { NoAuthMcpIntegrationAuth } from 'src/domain/mcp/domain/auth/no-auth-mcp-integration-auth.entity';
import { CustomMcpIntegration } from 'src/domain/mcp/domain/integrations/custom-mcp-integration.entity';
import { PredefinedMcpIntegration } from 'src/domain/mcp/domain/integrations/predefined-mcp-integration.entity';
import { PredefinedMcpIntegrationSlug } from 'src/domain/mcp/domain/value-objects/predefined-mcp-integration-slug.enum';
import type { ConfigField } from 'src/domain/mcp/domain/value-objects/integration-config-schema';
import type { FindAllUserIdsByOrgIdUseCase } from 'src/iam/users/application/use-cases/find-all-user-ids-by-org-id/find-all-user-ids-by-org-id.use-case';
import { McpIntegrationAddedNotifier } from './mcp-integration-added-notifier.service';

describe(McpIntegrationAddedNotifier.name, () => {
  const orgId = randomUUID();
  const actor = randomUUID();
  const anna = randomUUID();
  const ben = randomUUID();

  function anIntegration(userFields: ConfigField[]) {
    return new CustomMcpIntegration({
      name: 'Ratsinformationssystem',
      orgId,
      serverUrl: 'https://ris.example.de/mcp',
      auth: new NoAuthMcpIntegrationAuth(),
      configSchema: { authType: 'CUSTOM', orgFields: [], userFields },
      orgConfigValues: {},
    });
  }

  const personalToken: ConfigField = {
    key: 'personalToken',
    label: 'Persönliches Token',
    type: 'secret',
    headerName: 'Authorization',
    required: true,
  };

  function setup() {
    const notifyUsers = { execute: jest.fn().mockResolvedValue([]) };
    const notifier = new McpIntegrationAddedNotifier(
      {
        execute: jest.fn().mockResolvedValue([actor, anna, ben]),
      } as unknown as FindAllUserIdsByOrgIdUseCase,
      notifyUsers as unknown as NotifyUsersUseCase,
      createMockContextService(aUserContext({ userId: actor, orgId })),
    );
    return { notifier, notifyUsers };
  }

  it('notifies every organization member but the one who added it when each has to set it up', async () => {
    const { notifier, notifyUsers } = setup();
    const integration = anIntegration([personalToken]);

    await notifier.notify(integration);

    expect(notifyUsers.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        userIds: [anna, ben],
        orgId,
        subject: {
          kind: NotificationSubject.INTEGRATION,
          mcpIntegrationId: integration.id,
        },
        headline: 'Neue Integration für Sie verfügbar',
        subheadline: 'Ratsinformationssystem',
        body: 'Ihre Organisation hat die Integration „Ratsinformationssystem“ hinzugefügt. Aktivieren Sie sie in Ihren Kontoeinstellungen.',
      }),
    );
  });

  it('notifies nobody about an integration that works without per-user setup', async () => {
    const { notifier, notifyUsers } = setup();

    await notifier.notify(anIntegration([]));
    await notifier.notify(
      new PredefinedMcpIntegration({
        name: 'Test',
        orgId,
        slug: Object.values(PredefinedMcpIntegrationSlug)[0],
        serverUrl: 'https://predefined.example.de/mcp',
        auth: new NoAuthMcpIntegrationAuth(),
      }),
    );

    expect(notifyUsers.execute).not.toHaveBeenCalled();
  });

  it('does not fail when the notifications cannot be sent', async () => {
    const { notifier, notifyUsers } = setup();
    notifyUsers.execute.mockRejectedValue(new Error('db down'));

    await expect(
      notifier.notify(anIntegration([personalToken])),
    ).resolves.toBeUndefined();
  });
});
