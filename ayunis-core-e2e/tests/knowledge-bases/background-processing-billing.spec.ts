import { randomUUID } from 'node:crypto';
import { request } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';
import { config } from '../../src/config';
import { login } from '../../src/clients/api/auth.client';
import { generatedApi } from '../../src/clients/api/generated-api';
import {
  deleteCatalogModel,
  permitEmbeddingModel,
  removePermittedModel,
} from '../../src/clients/api/models.client';
import {
  createSuperAdminSubscription,
  e2eSubscriptionBilling,
  updateSuperAdminMonthlyCredits,
} from '../../src/clients/api/super-admin-subscriptions.client';
import {
  addWebsite,
  listSyncedLocations,
} from '../../src/clients/api/synced-locations.client';
import { makeSyncedLocationDue } from '../../src/clients/synced-locations-database.client';
import { findOrganizationUsage } from '../../src/clients/usage-database.client';
import { createApiContext } from '../../src/factories/api-context.factory';
import { createOrg } from '../../src/factories/org.factory';
import { expect, test } from '../../src/fixtures/test';
import {
  htmlPage,
  startWebsiteServer,
  type WebsiteServer,
} from '../../src/servers/website.server';

// Prices stay unset (the OCR and transcription platform prices and the
// embedding models' catalog token costs; other specs rely on it), so entries
// carry no charge; they are recorded all the same. The org's budget is a
// usage-based subscription's monthly credits, set to 0 to use it up.
const ORGANIZATION_DOCUMENT_PROCESSING = {
  kind: 'tokens',
  category: 'document_processing',
  attribution: 'organization',
  userId: null,
  apiKeyId: null,
};

let site: WebsiteServer;

test.beforeAll(async () => {
  site = await startWebsiteServer({
    '/abfall': htmlPage(
      'Abfallkalender Musterstadt',
      '<p>Die Biotonne wird in Musterstadt jeden Dienstag geleert.</p>',
    ),
  });
});

test.afterAll(async () => {
  await site.close();
});

test("a website sync is billed to the organization; while its credits are used up, Sync now is refused and a due sync waits paused for credits instead of failing", async ({
  browser,
}, testInfo) => {
  test.setTimeout(240_000);
  const key = randomUUID().slice(0, 8);
  const org = await createOrg(
    `sync-billing-${key}`,
    testInfo.outputPath('org.json'),
  );
  const api = await request.newContext({
    baseURL: config.apiURL,
    storageState: org.storageState,
  });
  const superAdmin = await createApiContext({ cookies: [], origins: [] });
  const context = await browser.newContext({ storageState: org.storageState });
  try {
    await login(superAdmin, 'admin@demo.local', 'admin');
    await createSuperAdminSubscription(superAdmin, org.orgId, {
      ...e2eSubscriptionBilling,
      type: 'USAGE_BASED',
      monthlyCredits: 1000,
    });
    await permitEmbeddingModel(api);
    const knowledgeBase = await generatedApi.knowledgeBasesControllerCreate(
      { ownerType: 'personal', name: `Abfall ${key}` },
      { api },
    );
    const location = await addWebsite(api, knowledgeBase.id, site.url('/abfall'));
    await expect
      .poll(async () => readyDocuments(api, knowledgeBase.id), {
        timeout: 60_000,
      })
      .toEqual(['Abfallkalender Musterstadt']);

    expect(await findOrganizationUsage(org.orgId)).toEqual([
      expect.objectContaining(ORGANIZATION_DOCUMENT_PROCESSING),
    ]);

    await updateSuperAdminMonthlyCredits(superAdmin, org.orgId, {
      monthlyCredits: 0,
    });
    const page = await context.newPage();
    await page.goto(`/knowledge-bases/${knowledgeBase.id}`);
    const item = page.getByTestId(`synced-location-${location.id}`);
    await expect(item).toHaveAttribute('data-sync-state', 'synced', {
      timeout: 30_000,
    });
    const syncNow = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname ===
          `/api/knowledge-bases/${knowledgeBase.id}/synced-locations/${location.id}/sync`,
    );
    await item.getByTestId('synced-location-sync-now').click();
    const refused = await syncNow;
    expect(refused.status()).toBe(429);
    expect(await refused.json()).toMatchObject({
      code: 'CREDIT_BUDGET_EXCEEDED',
    });
    await expect(
      page.locator('[data-sonner-toast][data-type="error"]'),
    ).toBeVisible();

    // The sweep takes a due location within a minute.
    await makeSyncedLocationDue(location.id);
    await expect
      .poll(
        async () => {
          const [synced] = (await listSyncedLocations(api, knowledgeBase.id))
            .data;
          return {
            pauseReason: synced.pauseReason,
            paused: synced.pausedUntil !== null,
            syncing: synced.syncingSince !== null,
            failed: synced.failedCount,
          };
        },
        { timeout: 120_000 },
      )
      .toEqual({ pauseReason: 'credits', paused: true, syncing: false, failed: 0 });
    await page.reload();
    await expect(item).toHaveAttribute('data-sync-state', 'paused');
    await expect(item).toHaveAttribute('data-pause-reason', 'credits');
    expect(await readyDocuments(api, knowledgeBase.id)).toEqual([
      'Abfallkalender Musterstadt',
    ]);
    expect(await findOrganizationUsage(org.orgId)).toHaveLength(1);
  } finally {
    await context.close();
    await superAdmin.dispose();
    await api.dispose();
  }
});

test('switching the embedding model re-embeds each document billed to the organization', async ({}, testInfo) => {
  test.setTimeout(180_000);
  const key = randomUUID().slice(0, 8);
  const org = await createOrg(
    `reembedding-billing-${key}`,
    testInfo.outputPath('org.json'),
  );
  const api = await request.newContext({
    baseURL: config.apiURL,
    storageState: org.storageState,
  });
  const superAdmin = await createApiContext({ cookies: [], origins: [] });
  let replacementId: string | null = null;
  try {
    await permitEmbeddingModel(api);
    const [original] =
      await generatedApi.modelsControllerGetAvailableEmbeddingModels({ api });
    const knowledgeBase = await generatedApi.knowledgeBasesControllerCreate(
      { ownerType: 'personal', name: `Satzungen ${key}` },
      { api },
    );
    for (const name of ['hundesteuer', 'friedhof'])
      await uploadTextDocument(api, knowledgeBase.id, `${name}-${key}.txt`);
    await expect
      .poll(async () => readyDocuments(api, knowledgeBase.id), {
        timeout: 60_000,
      })
      .toHaveLength(2);
    const uploaded = await findOrganizationUsage(org.orgId);
    expect(uploaded.map(({ attribution }) => attribution)).toEqual([
      'user',
      'user',
    ]);

    await login(superAdmin, 'admin@demo.local', 'admin');
    const replacement =
      await generatedApi.superAdminEmbeddingCatalogModelsControllerCreateEmbeddingModel(
        {
          name: `e2e-embed-billing-${key}`,
          provider: 'mistral',
          displayName: `E2E Embed Billing ${key}`,
          dimensions: 1536,
          isArchived: false,
        },
        { api: superAdmin },
      );
    replacementId = replacement.id;
    await removePermittedModel(api, original.permittedModelId!);
    await generatedApi.modelsControllerCreatePermittedModel(
      { modelId: replacement.id },
      { api },
    );

    await expect
      .poll(
        async () =>
          (await findOrganizationUsage(org.orgId)).slice(uploaded.length),
        { timeout: 60_000 },
      )
      .toEqual([
        expect.objectContaining(ORGANIZATION_DOCUMENT_PROCESSING),
        expect.objectContaining(ORGANIZATION_DOCUMENT_PROCESSING),
      ]);
    expect(await readyDocuments(api, knowledgeBase.id)).toHaveLength(2);
    await generatedApi.knowledgeBasesControllerDelete(knowledgeBase.id, { api });
  } finally {
    await discardEmbeddingModel(api, superAdmin, replacementId);
    await superAdmin.dispose();
    await api.dispose();
  }
});

async function discardEmbeddingModel(
  api: APIRequestContext,
  superAdmin: APIRequestContext,
  modelId: string | null,
): Promise<void> {
  if (!modelId) return;
  const permit = (
    await generatedApi.modelsControllerGetAvailableEmbeddingModels({ api })
  ).find((model) => model.modelId === modelId)?.permittedModelId;
  if (permit) await removePermittedModel(api, permit);
  await deleteCatalogModel(superAdmin, modelId);
}

async function readyDocuments(
  api: APIRequestContext,
  knowledgeBaseId: string,
): Promise<string[]> {
  return (
    await generatedApi.knowledgeBasesControllerListDocuments(knowledgeBaseId, {
      api,
    })
  ).data
    .filter(({ status }) => status === 'ready')
    .map(({ name }) => name)
    .sort();
}

async function uploadTextDocument(
  api: APIRequestContext,
  knowledgeBaseId: string,
  name: string,
): Promise<void> {
  const response = await api.post(
    `/api/knowledge-bases/${knowledgeBaseId}/documents`,
    {
      multipart: {
        file: {
          name,
          mimeType: 'text/plain',
          buffer: Buffer.from(`# ${name}\n\nDie Satzung gilt ab dem 1. Januar.`),
        },
      },
    },
  );
  expect(response.ok()).toBe(true);
}
