import { login } from '../../src/clients/api/auth.client';
import {
  createEmbeddingCatalogModel,
  deleteCatalogModel,
  getCatalogModel,
} from '../../src/clients/api/models.client';
import { dismissWelcomeVideo } from '../../src/clients/api/onboarding.client';
import { test, expect } from '../../src/fixtures/test';
import { loginThroughUi } from '../../src/flows/auth.flow';

test.use({ storageState: { cookies: [], origins: [] } });

test('super admin removes the price of a catalog model', async ({
  page,
  publicApi,
}) => {
  const uniqueKey = Date.now().toString();

  await login(publicApi, 'admin@demo.local', 'admin');
  // The welcome video dialog blocks the UI; an earlier spec in the same
  // shard may or may not have dismissed it for the seeded admin.
  await dismissWelcomeVideo(publicApi);
  const catalogModel = await createEmbeddingCatalogModel(publicApi, {
    name: `e2e-price-${uniqueKey}`,
    displayName: `E2E Price ${uniqueKey}`,
    inputTokenCost: 0.13,
    outputTokenCost: 0,
  });

  try {
    await loginThroughUi(page, 'admin@demo.local', 'admin');
    await page.goto('/super-admin-settings/models-catalog');

    await page.getByTestId(`model-catalog-edit-${catalogModel.id}`).click();
    let dialog = page.getByRole('dialog');
    const inputCost = dialog.getByTestId('model-catalog-input-token-cost');
    const outputCost = dialog.getByTestId('model-catalog-output-token-cost');
    await expect(inputCost).toHaveValue('0.13');
    await expect(outputCost).toHaveValue('0');
    await inputCost.clear();
    await outputCost.clear();
    await dialog.getByRole('button', { name: /Save|Speichern/ }).click();
    await expect(dialog).toBeHidden();

    const stored = await getCatalogModel(publicApi, catalogModel.id);
    expect(stored).not.toHaveProperty('inputTokenCost');
    expect(stored).not.toHaveProperty('outputTokenCost');

    await page.getByTestId(`model-catalog-edit-${catalogModel.id}`).click();
    dialog = page.getByRole('dialog');
    await expect(dialog.getByTestId('model-catalog-input-token-cost')).toHaveValue('');
    await expect(dialog.getByTestId('model-catalog-output-token-cost')).toHaveValue('');
  } finally {
    await deleteCatalogModel(publicApi, catalogModel.id);
  }
});
