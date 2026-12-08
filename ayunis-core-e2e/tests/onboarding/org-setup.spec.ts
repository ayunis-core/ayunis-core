import { CreateInviteDtoRole } from '../../src/clients/generated/ayunisCoreAPI.schemas';
import { generatedApi } from '../../src/clients/api/generated-api';
import { findLanguageCandidateWithTools } from '../../src/clients/api/models.client';
import {
  getOnboardingStage,
  requestOrgSetupCompletion,
} from '../../src/clients/api/onboarding.client';
import { getThread } from '../../src/clients/api/threads.client';
import { createNewOrgAdminSession } from '../../src/factories/org.factory';
import { createMemberSession } from '../../src/factories/user.factory';
import { expect, test } from '../../src/fixtures/test';

// A new organization has no models, so its admin's welcome is the only way
// into the app that offers a chat.
test("a new organization's admin enables models and memory in the welcome, which then starts their first chat", async ({
  browser,
  mail,
}) => {
  test.setTimeout(120_000);
  const key = `org-setup-${Date.now()}`;
  const { api: adminApi, orgName } = await createNewOrgAdminSession(key);
  const { api: memberApi } = await createMemberSession(
    adminApi,
    mail,
    `${key}-member`,
  );
  const context = await browser.newContext({
    storageState: await adminApi.storageState(),
  });
  const page = await context.newPage();
  const curtain = page.getByTestId('onboarding-curtain');
  try {
    expect(await getOnboardingStage(adminApi)).toMatchObject({
      stage: 'welcome',
      modelId: null,
      orgName,
      orgSetup: true,
    });
    // Only admins complete the setup.
    expect((await requestOrgSetupCompletion(memberApi, true)).status()).toBe(
      403,
    );

    const model = await findLanguageCandidateWithTools(adminApi);

    await page.goto('/chat');
    await expect(curtain).toHaveAttribute('data-phase', 'models', {
      timeout: 15_000,
    });
    await page.getByTestId(`onboarding-setup-model-${model.modelId}`).click();
    await page.getByTestId('onboarding-setup-models-save').click();
    await expect(curtain).toHaveAttribute('data-phase', 'memory');
    await page.getByTestId('onboarding-setup-memory-on').click();
    await expect(curtain).toHaveAttribute('data-phase', 'video');

    const grants =
      await generatedApi.modelsControllerGetOrgPermittedLanguageModels({
        api: adminApi,
      });
    expect(grants).toEqual([
      expect.objectContaining({
        modelId: model.modelId,
        memoryAccess: true,
        chatHistoryAccess: true,
      }),
    ]);

    await page.getByTestId('onboarding-curtain-start').click();
    await page.getByTestId('onboarding-curtain-chapter').click();
    await expect(page).toHaveURL(/\/chats\/[0-9a-f-]+/);
    const threadId = /\/chats\/([0-9a-f-]+)/.exec(page.url())?.[1] ?? '';
    expect(await getThread(adminApi, threadId)).toMatchObject({
      origin: { kind: 'onboarding', stage: 'welcome' },
    });

    // The setup is done for the organization: a later admin skips it.
    const { api: secondAdminApi } = await createMemberSession(
      adminApi,
      mail,
      `${key}-admin`,
      CreateInviteDtoRole.admin,
      { onboarded: false },
    );
    try {
      expect(await getOnboardingStage(secondAdminApi)).toMatchObject({
        stage: 'welcome',
        orgSetup: false,
      });
      expect(
        (await requestOrgSetupCompletion(secondAdminApi, false)).status(),
      ).toBe(409);
    } finally {
      await secondAdminApi.dispose();
    }
  } finally {
    await context.close();
    await memberApi.dispose();
    await adminApi.dispose();
  }
});
