import { randomUUID } from 'node:crypto';
import type { APIRequestContext, Page } from '@playwright/test';
import { login } from '../../src/clients/api/auth.client';
import {
  archiveLanguageCatalogModel,
  createLanguageCatalogModel,
  permitLanguageModel,
} from '../../src/clients/api/models.client';
import {
  createSuperAdminTrial,
  updateSuperAdminTrial,
} from '../../src/clients/api/super-admin-trials.client';
import { createEmptyThread } from '../../src/clients/api/threads.client';
import type { LanguageModelResponseDto } from '../../src/clients/generated/ayunisCoreAPI.schemas';
import { createApiContext } from '../../src/factories/api-context.factory';
import {
  createOrg,
  createOrgWithoutTrial,
} from '../../src/factories/org.factory';
import type { OrgContext } from '../../src/factories/org.factory';
import { test, expect } from '../../src/fixtures/test';
import { sendMessage } from '../../src/flows/chat.flow';

const TRIAL_CREDITS_USED_UP =
  /Ihre Test-Credits sind aufgebraucht|Your trial credits are used up/;
const NO_ACTIVE_SUBSCRIPTION =
  /Ihre Organisation hat kein aktives Abonnement|Your organization has no active subscription/;

interface ChatModel {
  catalog: LanguageModelResponseDto;
  permittedId: string;
}

test.use({ storageState: { cookies: [], origins: [] } });

/** A model without a price consumes no credits; the other has a token price. */
async function createCatalogModels(superAdminApi: APIRequestContext, key: string) {
  const free = await createLanguageCatalogModel(superAdminApi, {
    name: `e2e-free-${key}`,
    displayName: `E2E Free ${key}`,
  });
  const paid = await createLanguageCatalogModel(superAdminApi, {
    name: `e2e-paid-${key}`,
    displayName: `E2E Paid ${key}`,
    inputTokenCost: 2.5,
    outputTokenCost: 10,
  });
  return { free, paid };
}

async function signInOrgAdmin(
  page: Page,
  org: OrgContext,
): Promise<APIRequestContext> {
  const api = await createApiContext({ cookies: [], origins: [] });
  await login(api, org.admin.email, org.admin.password);
  await page.context().addCookies((await api.storageState()).cookies);
  return api;
}

async function permit(
  api: APIRequestContext,
  catalog: LanguageModelResponseDto,
): Promise<ChatModel> {
  return { catalog, permittedId: (await permitLanguageModel(api, catalog.id)).id };
}

async function chatIn(page: Page, api: APIRequestContext, model: ChatModel) {
  const thread = await createEmptyThread(api, model.permittedId);
  await page.goto(`/chats/${thread.id}`);
  await sendMessage(page, 'Welche Unterlagen braucht ein Bauantrag?');
}

function answer(page: Page, model: ChatModel) {
  return page
    .getByTestId('assistant-message')
    .filter({ hasText: `${model.catalog.provider}::${model.catalog.name}` });
}

function errorToast(page: Page, reason: RegExp) {
  return page
    .locator('[data-sonner-toast][data-type="error"]')
    .filter({ hasText: reason });
}

test('once its trial credits are used up, an organization still chats with free models and is refused paid ones with the trial message', async ({
  page,
  publicApi,
}) => {
  test.slow();
  const key = randomUUID().slice(0, 8);
  await login(publicApi, 'admin@demo.local', 'admin');
  const catalog = await createCatalogModels(publicApi, key);
  const org = await createOrg(
    `trial-used-up-${key}`,
    test.info().outputPath(`trial-used-up-${key}.json`),
  );
  const api = await signInOrgAdmin(page, org);
  try {
    const free = await permit(api, catalog.free);
    const paid = await permit(api, catalog.paid);

    await chatIn(page, api, paid);
    await expect(answer(page, paid)).toBeVisible();
    await updateSuperAdminTrial(publicApi, org.orgId, { creditAllowance: 0 });

    await chatIn(page, api, paid);
    await expect(errorToast(page, TRIAL_CREDITS_USED_UP)).toBeVisible();
    await expect(answer(page, paid)).toHaveCount(0);

    await chatIn(page, api, free);
    await expect(answer(page, free)).toBeVisible();
  } finally {
    await api.dispose();
    await archiveLanguageCatalogModel(publicApi, catalog.free);
    await archiveLanguageCatalogModel(publicApi, catalog.paid);
  }
});

test('an organization with neither subscription nor trial chats with free models and is refused paid ones until it gets a trial', async ({
  page,
  publicApi,
}) => {
  test.slow();
  const key = randomUUID().slice(0, 8);
  await login(publicApi, 'admin@demo.local', 'admin');
  const catalog = await createCatalogModels(publicApi, key);
  const org = await createOrgWithoutTrial(
    publicApi,
    `no-trial-${key}`,
    test.info().outputPath(`no-trial-${key}.json`),
  );
  const api = await signInOrgAdmin(page, org);
  try {
    const free = await permit(api, catalog.free);
    const paid = await permit(api, catalog.paid);

    await chatIn(page, api, paid);
    await expect(errorToast(page, NO_ACTIVE_SUBSCRIPTION)).toBeVisible();
    await expect(answer(page, paid)).toHaveCount(0);

    await chatIn(page, api, free);
    await expect(answer(page, free)).toBeVisible();

    await createSuperAdminTrial(publicApi, org.orgId, 1_000_000);
    await chatIn(page, api, paid);
    await expect(answer(page, paid)).toBeVisible();
  } finally {
    await api.dispose();
    await archiveLanguageCatalogModel(publicApi, catalog.free);
    await archiveLanguageCatalogModel(publicApi, catalog.paid);
  }
});
