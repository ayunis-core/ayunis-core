import type { Page } from '@playwright/test';
import { generatedApi } from '../../src/clients/api/generated-api';
import { getOnboardingStage } from '../../src/clients/api/onboarding.client';
import { getThread } from '../../src/clients/api/threads.client';
import { createMemberSession } from '../../src/factories/user.factory';
import { expect, test } from '../../src/fixtures/test';

async function openedThreadId(page: Page): Promise<string> {
  await expect(page).toHaveURL(/\/chats\/[0-9a-f-]+/);
  await expect(page.getByTestId('assistant-message').first()).toBeVisible();
  const threadId = /\/chats\/([0-9a-f-]+)/.exec(page.url())?.[1];
  if (!threadId) throw new Error(`No thread id in URL ${page.url()}`);
  return threadId;
}

// The worker org's model has no memory access, so the welcome keeps the
// profile in the user's personal instructions.
test('a new user is welcomed full screen until they have a chat, and the welcome starts their first chat', async ({
  api,
  mail,
  browser,
  org,
}) => {
  test.setTimeout(90_000);
  const { member, api: memberApi } = await createMemberSession(
    api,
    mail,
    `welcome-${Date.now()}`,
    undefined,
    { onboarded: false },
  );
  const context = await browser.newContext({
    storageState: await memberApi.storageState(),
  });
  const page = await context.newPage();
  const curtain = page.getByTestId('onboarding-curtain');
  try {
    expect(await getOnboardingStage(memberApi)).toMatchObject({
      stage: 'welcome',
      orgName: org.orgName,
    });

    await page.goto('/chat');
    await expect(curtain).toHaveAttribute('data-phase', 'greeting');
    await page.getByTestId('onboarding-curtain-skip').click();
    await expect(curtain).toHaveCount(0);
    await expect(page.getByTestId('new-chat-onboarding-hint')).toHaveAttribute(
      'data-stage',
      'welcome',
    );

    // Skipping is not remembered: without a chat the welcome comes back.
    await page.reload();
    await expect(curtain).toHaveAttribute('data-phase', 'video', {
      timeout: 15_000,
    });
    await page.getByTestId('onboarding-curtain-start').click();
    await page.getByTestId('onboarding-curtain-chapter').click();

    const threadId = await openedThreadId(page);
    expect(await getThread(memberApi, threadId)).toMatchObject({
      origin: { kind: 'onboarding', stage: 'welcome' },
      isAnonymous: false,
    });
    expect(await getOnboardingStage(memberApi)).toMatchObject({
      stage: 'profile',
    });
  } finally {
    await context.close();
    await generatedApi.userControllerDeleteUser(member.id, { api });
    await memberApi.dispose();
  }
});
