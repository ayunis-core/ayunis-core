import { randomUUID } from 'node:crypto';
import { request } from '@playwright/test';
import type { APIRequestContext, Page } from '@playwright/test';
import { config } from '../../src/config';
import { login } from '../../src/clients/api/auth.client';
import { generatedApi } from '../../src/clients/api/generated-api';
import {
  getEffectiveDefaultModel,
  permitEmbeddingModel,
} from '../../src/clients/api/models.client';
import { createRecording } from '../../src/clients/api/recordings.client';
import { createPersonalSkill } from '../../src/clients/api/skills.client';
import {
  requestSourceUpload,
  type SourceUploadTarget,
} from '../../src/clients/api/source-uploads.client';
import {
  createSuperAdminSubscription,
  e2eSubscriptionBilling,
  updateSuperAdminMonthlyCredits,
} from '../../src/clients/api/super-admin-subscriptions.client';
import {
  listSyncedLocations,
  requestSyncedLocations,
} from '../../src/clients/api/synced-locations.client';
import { createEmptyThread } from '../../src/clients/api/threads.client';
import { createApiContext } from '../../src/factories/api-context.factory';
import { createOrg } from '../../src/factories/org.factory';
import { createPdf } from '../../src/factories/pdf.factory';
import { createMemberSession } from '../../src/factories/user.factory';
import { expect, test } from '../../src/fixtures/test';

const PDF = {
  fileName: 'Protokoll.pdf',
  mimeType: 'application/pdf',
  fileSize: 4096,
};
const AUDIO = { fileName: 'sitzung.mp3', mimeType: 'audio/mpeg', fileSize: 4096 };

/** One upload target of each kind, owned by the principal of `api`. */
async function uploadTargets(api: APIRequestContext, key: string) {
  const model = await getEffectiveDefaultModel(api);
  if (!model) throw new Error('No default model is configured');
  const [thread, knowledgeBase, skill, recording] = await Promise.all([
    createEmptyThread(api, model.id),
    generatedApi.knowledgeBasesControllerCreate(
      { ownerType: 'personal', name: `Protokolle ${key}` },
      { api },
    ),
    createPersonalSkill(api, `Bürgeranfragen ${key}`),
    createRecording(api, { ownerType: 'personal', name: `Sitzung ${key}` }),
  ]);
  return {
    knowledgeBaseId: knowledgeBase.id,
    targets: [
      ['threads', thread.id, PDF],
      ['knowledge-bases', knowledgeBase.id, PDF],
      ['skills', skill.id, PDF],
      ['recordings', recording.id, AUDIO],
    ] as const satisfies ReadonlyArray<
      readonly [SourceUploadTarget, string, typeof PDF]
    >,
  };
}

async function uploadCodes(
  api: APIRequestContext,
  targets: Awaited<ReturnType<typeof uploadTargets>>['targets'],
) {
  return Promise.all(
    targets.map(async ([target, id, file]) => {
      const response = await requestSourceUpload(api, target, id, file);
      if (response.ok()) return response.status();
      return ((await response.json()) as { code: string }).code;
    }),
  );
}

function refusalOf(page: Page, path: string) {
  return page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname === path,
  );
}

test('uploads and websites are refused with the reason while the organization budget is used up, a member over their own limit is refused while the admin still uploads, and an organization without a budget is never refused', async ({
  browser,
  mail,
}, testInfo) => {
  test.setTimeout(180_000);
  const key = randomUUID().slice(0, 8);
  const org = await createOrg(
    `credit-refusal-${key}`,
    testInfo.outputPath('org.json'),
  );
  const admin = await request.newContext({
    baseURL: config.apiURL,
    storageState: org.storageState,
  });
  const superAdmin = await createApiContext({ cookies: [], origins: [] });
  const context = await browser.newContext({ storageState: org.storageState });
  const { member, api: memberApi } = await createMemberSession(
    admin,
    mail,
    `credit-refusal-${key}`,
  );
  try {
    await permitEmbeddingModel(admin);
    const own = await uploadTargets(admin, key);
    const members = await uploadTargets(memberApi, `${key}-member`);

    // Without a usage-based subscription there is no budget to run out of.
    expect(await uploadCodes(admin, own.targets)).toEqual([201, 201, 201, 201]);

    await login(superAdmin, 'admin@demo.local', 'admin');
    await createSuperAdminSubscription(superAdmin, org.orgId, {
      ...e2eSubscriptionBilling,
      type: 'USAGE_BASED',
      monthlyCredits: 1,
    });
    await updateSuperAdminMonthlyCredits(superAdmin, org.orgId, {
      monthlyCredits: 0,
    });

    const page = await context.newPage();
    await page.goto(`/knowledge-bases/${own.knowledgeBaseId}`);
    const uploadPath = `/api/knowledge-bases/${own.knowledgeBaseId}/uploads`;
    const uploadRefusal = refusalOf(page, uploadPath);
    await page.getByTestId('knowledge-base-document-upload-input').setInputFiles({
      name: `bericht-${key}.pdf`,
      mimeType: 'application/pdf',
      buffer: createPdf('Haushaltsplan 2026', key),
    });
    const refusedUpload = await uploadRefusal;
    expect(refusedUpload.status()).toBe(429);
    expect(await refusedUpload.json()).toMatchObject({
      code: 'CREDIT_BUDGET_EXCEEDED',
    });
    const errorToast = page.locator('[data-sonner-toast][data-type="error"]');
    await expect(errorToast).toBeVisible();
    // Gone before the next refusal, so the toast below is that refusal's.
    await expect(errorToast).toHaveCount(0, { timeout: 15_000 });

    const websitePath = `/api/knowledge-bases/${own.knowledgeBaseId}/urls`;
    const websiteRefusal = refusalOf(page, websitePath);
    await page.getByTestId('knowledge-base-documents-add').click();
    await page.getByTestId('knowledge-base-documents-add-url').click();
    await page.getByTestId('website-url').fill('https://www.musterstadt.de/');
    await page.getByTestId('website-add').click();
    const refusedWebsite = await websiteRefusal;
    expect(refusedWebsite.status()).toBe(429);
    expect(await refusedWebsite.json()).toMatchObject({
      code: 'CREDIT_BUDGET_EXCEEDED',
    });
    await expect(errorToast).toBeVisible();
    await expect(page.getByTestId('website-url-error')).toBeHidden();
    expect(
      (await listSyncedLocations(admin, own.knowledgeBaseId)).data,
    ).toEqual([]);

    const budgetRefusal = Array(4).fill('CREDIT_BUDGET_EXCEEDED');
    expect(await uploadCodes(admin, own.targets)).toEqual(budgetRefusal);
    expect(await uploadCodes(memberApi, members.targets)).toEqual(
      budgetRefusal,
    );

    await updateSuperAdminMonthlyCredits(superAdmin, org.orgId, {
      monthlyCredits: 10_000,
    });
    await generatedApi.creditLimitsControllerSetUserLimit(
      member.id,
      { monthlyCredits: 0 },
      { api: admin },
    );

    expect(await uploadCodes(memberApi, members.targets)).toEqual(
      Array(4).fill('USER_CREDIT_LIMIT_EXCEEDED'),
    );
    const memberWebsite = await requestSyncedLocations.addWebsite(
      memberApi,
      members.knowledgeBaseId,
      'https://www.musterstadt.de/',
    );
    expect(memberWebsite.status()).toBe(429);
    expect(await uploadCodes(admin, own.targets)).toEqual([201, 201, 201, 201]);
  } finally {
    await context.close();
    await memberApi.dispose();
    await superAdmin.dispose();
    await admin.dispose();
  }
});
