import { setUserIntegrationConfig } from '../../src/clients/api/integrations.client';
import {
  createEchoMcpIntegration,
  createPersonalEchoMcpIntegration,
} from '../../src/factories/mcp-integration.factory';
import { createMemberSession } from '../../src/factories/user.factory';
import { expect, test } from '../../src/fixtures/test';
import { sendMessage } from '../../src/flows/chat.flow';
import {
  confirmToolCall,
  toolConfirmationCard,
} from '../../src/flows/tool-confirmation.flow';
import {
  MCP_ECHO_PROMPT,
  startEchoMcpServer,
} from '../../src/servers/echo-mcp.server';

// Nothing is attached in these chats: the mock model activates the
// integrations whose name the message contains with `activate_mcp`, then
// calls their echo tool, or answers `mcp-tool-unavailable::activatable=<keys>`
// when it cannot (ayunis-core-backend/.../mock-mcp-tool-response.ts).

test('a new chat activates the integration a request needs and runs its tool only after confirmation', async ({
  page,
  api,
  echoMcpServer,
}) => {
  const integration = await createEchoMcpIntegration(api, echoMcpServer);
  const text = `${integration.name} Ratssitzung`;

  await page.goto('/chat');
  await sendMessage(page, `${MCP_ECHO_PROMPT}${text}`);

  const card = toolConfirmationCard(page);
  await expect(card).toHaveAttribute('data-state', 'pending');
  await expect(card).toContainText('echo');
  await expect(card).toContainText(text);
  const activation = page.getByTestId('agent-run-tool-step').first();
  await expect(activation).toHaveAttribute('data-tool-name', 'activate_mcp');
  await expect(activation).toHaveAttribute('data-status', 'done');
  await expect(activation).toContainText(integration.name);
  expect(echoMcpServer.calls).toEqual([]);

  await confirmToolCall(page);

  await expect(page.getByTestId('assistant-message').last()).toContainText(
    `mcp-tool-result::echo::${text}`,
  );
  expect(echoMcpServer.calls).toEqual([text]);
  await expect(
    page.getByTestId(`chat-integration-${integration.id}`),
  ).toContainText(integration.name);
});

test("an integration that needs personal credentials is activated for a user only after they saved their own, never through another user's", async ({
  api,
  browser,
  mail,
}) => {
  test.setTimeout(90_000);
  const personal = await startEchoMcpServer();
  const adminToken = `admin-${Date.now()}`;
  const memberToken = `member-${Date.now()}`;
  const { api: memberApi } = await createMemberSession(
    api,
    mail,
    `mcp-activation-${Date.now()}`,
  );
  const memberContext = await browser.newContext({
    storageState: await memberApi.storageState(),
  });
  try {
    const integration = await createPersonalEchoMcpIntegration(api, personal);
    // Saving checks the token against the server. Afterwards it accepts only
    // the member's token, so a successful call proves whose token was used.
    personal.setAcceptedToken(adminToken);
    await setUserIntegrationConfig(api, integration.id, {
      configValues: { personalToken: adminToken },
    });
    personal.setAcceptedToken(memberToken);
    const memberPage = await memberContext.newPage();
    const requestsBeforeDenied = personal.requestCount;

    await memberPage.goto('/chat');
    await sendMessage(
      memberPage,
      `${MCP_ECHO_PROMPT}${integration.name} ohne Zugang`,
    );
    const deniedReply = memberPage.getByTestId('assistant-message').last();
    await expect(deniedReply).toContainText(
      'mcp-tool-unavailable::activatable=',
    );
    await expect(deniedReply).not.toContainText(integration.name);
    await expect(memberPage.getByTestId('tool-confirmation')).toHaveCount(0);
    expect(personal.requestCount).toBe(requestsBeforeDenied);

    await memberPage.goto('/settings/integrations');
    await memberPage
      .getByTestId(`integration-configure-${integration.id}`)
      .click();
    await memberPage.getByTestId('user-config-personalToken').fill(memberToken);
    await memberPage.getByTestId('user-config-save').click();
    await expect(memberPage.getByRole('dialog')).toBeHidden();

    const allowed = `${integration.name} mit Zugang`;
    await memberPage.goto('/chat');
    await sendMessage(memberPage, `${MCP_ECHO_PROMPT}${allowed}`);
    await confirmToolCall(memberPage);
    await expect(
      memberPage.getByTestId('assistant-message').last(),
    ).toContainText(`mcp-tool-result::echo::${allowed}`);
    expect(personal.calls).toEqual([allowed]);
  } finally {
    await memberContext.close();
    await memberApi.dispose();
    await personal.close();
  }
});
