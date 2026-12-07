import { request } from '@playwright/test';
import type { APIRequestContext, Locator, Page } from '@playwright/test';
import {
  requestChatCompletionWithApiKey,
  requestModelsWithApiKey,
} from '../../src/clients/api/api-keys.client';
import { login } from '../../src/clients/api/auth.client';
import { generatedApi } from '../../src/clients/api/generated-api';
import {
  archiveLanguageCatalogModel,
  createLanguageCatalogModel,
  deleteCatalogModel,
  permitLanguageModel,
  removePermittedModel,
} from '../../src/clients/api/models.client';
import { dismissWelcomeVideo } from '../../src/clients/api/onboarding.client';
import { test, expect } from '../../src/fixtures/test';
import { loginThroughUi } from '../../src/flows/auth.flow';

test.use({ storageState: { cookies: [], origins: [] } });

interface ChatCompletionResponse {
  model: string;
  choices: Array<{ message: { content: string | null } }>;
}

interface ModelListResponse {
  data: Array<{ id: string }>;
}

async function openEditDialog(page: Page, modelId: string): Promise<Locator> {
  await page.getByTestId(`model-catalog-edit-${modelId}`).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  return dialog;
}

async function save(dialog: Locator): Promise<void> {
  await dialog.getByRole('button', { name: /Save|Speichern/ }).click();
}

async function addAlias(dialog: Locator, index: number, alias: string) {
  await dialog.getByTestId('model-catalog-add-alias').click();
  await dialog.getByTestId(`model-catalog-alias-${index}`).fill(alias);
}

async function complete(
  client: APIRequestContext,
  secret: string,
  model: string,
): Promise<{ status: number; body: ChatCompletionResponse }> {
  const response = await requestChatCompletionWithApiKey(client, secret, model);
  return {
    status: response.status(),
    body: (await response.json()) as ChatCompletionResponse,
  };
}

async function listedModelIds(
  client: APIRequestContext,
  secret: string,
): Promise<string[]> {
  const response = await requestModelsWithApiKey(client, secret);
  const list = (await response.json()) as ModelListResponse;
  return list.data.map(({ id }) => id);
}

test('API clients keep their model alias across a provider model swap and an alias rename', async ({
  page,
  api,
  publicApi,
}) => {
  test.slow();
  const uniqueKey = Date.now().toString();
  const alias = `e2e-alias-${uniqueKey}`;
  const newAlias = `e2e-alias-new-${uniqueKey}`;
  const takenAlias = `e2e-taken-${uniqueKey}`;
  const firstVersion = `e2e-provider-v1-${uniqueKey}`;
  const secondVersion = `e2e-provider-v2-${uniqueKey}`;

  await login(publicApi, 'admin@demo.local', 'admin');
  await dismissWelcomeVideo(publicApi);
  const catalogModel = await createLanguageCatalogModel(publicApi, {
    name: firstVersion,
    aliases: [alias],
    displayName: `E2E Alias ${uniqueKey}`,
  });
  const otherModel = await createLanguageCatalogModel(publicApi, {
    name: `e2e-other-${uniqueKey}`,
    aliases: [takenAlias],
    displayName: `E2E Taken Alias ${uniqueKey}`,
  });
  const permittedModel = await permitLanguageModel(api, catalogModel.id);
  const { secret } = await generatedApi.apiKeysControllerCreateApiKey(
    { name: `E2E model alias ${uniqueKey}` },
    { api },
  );
  const client = await request.newContext();

  try {
    let result = await complete(client, secret, alias);
    expect(result.status).toBe(200);
    expect(result.body.model).toBe(alias);
    expect(result.body.choices[0]?.message.content).toBe(
      `openai::${firstVersion}`,
    );
    expect((await complete(client, secret, firstVersion)).status).toBe(404);

    await loginThroughUi(page, 'admin@demo.local', 'admin');
    await page.goto('/super-admin-settings/models-catalog');
    let dialog = await openEditDialog(page, catalogModel.id);
    await dialog.getByTestId('model-catalog-name').fill(secondVersion);
    await save(dialog);
    await expect(dialog).toBeHidden();

    result = await complete(client, secret, alias);
    expect(result.status).toBe(200);
    expect(result.body.model).toBe(alias);
    expect(result.body.choices[0]?.message.content).toBe(
      `openai::${secondVersion}`,
    );
    expect(await listedModelIds(client, secret)).toContain(alias);
    expect(await listedModelIds(client, secret)).not.toContain(secondVersion);

    dialog = await openEditDialog(page, catalogModel.id);
    await addAlias(dialog, 1, newAlias);
    await save(dialog);
    await expect(dialog).toBeHidden();

    for (const requested of [alias, newAlias]) {
      result = await complete(client, secret, requested);
      expect(result.status).toBe(200);
      expect(result.body.model).toBe(requested);
      expect(result.body.choices[0]?.message.content).toBe(
        `openai::${secondVersion}`,
      );
    }
    expect(await listedModelIds(client, secret)).toEqual(
      expect.arrayContaining([alias, newAlias]),
    );

    dialog = await openEditDialog(page, catalogModel.id);
    await addAlias(dialog, 2, takenAlias);
    await save(dialog);
    await expect(dialog.getByTestId('model-catalog-alias-2')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    await dialog.getByTestId('model-catalog-remove-alias-2').click();
    await dialog.getByTestId('model-catalog-remove-alias-0').click();
    await save(dialog);
    await expect(dialog).toBeHidden();

    expect((await complete(client, secret, alias)).status).toBe(404);
    expect(await listedModelIds(client, secret)).not.toContain(alias);
    result = await complete(client, secret, newAlias);
    expect(result.status).toBe(200);
    expect(result.body.model).toBe(newAlias);
  } finally {
    await client.dispose();
    await removePermittedModel(api, permittedModel.id);
    await deleteCatalogModel(publicApi, otherModel.id);
    // Usage recorded by the completions blocks deletion.
    await archiveLanguageCatalogModel(publicApi, {
      ...catalogModel,
      name: secondVersion,
      aliases: [newAlias],
    });
  }
});
