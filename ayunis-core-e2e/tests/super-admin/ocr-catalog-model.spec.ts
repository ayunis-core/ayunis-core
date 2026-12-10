import { login } from '../../src/clients/api/auth.client';
import {
  deleteCatalogModelByName,
  findCatalogModelByName,
} from '../../src/clients/api/models.client';
import { dismissWelcomeVideo } from '../../src/clients/api/onboarding.client';
import { test, expect } from '../../src/fixtures/test';
import { loginThroughUi } from '../../src/flows/auth.flow';

test.use({ storageState: { cookies: [], origins: [] } });

test('super admin creates, edits, archives and deletes an OCR model in the catalog', async ({
  page,
  publicApi,
}) => {
  const name = `e2e-ocr-${Date.now()}`;

  await login(publicApi, 'admin@demo.local', 'admin');
  // The welcome video dialog blocks the UI; an earlier spec in the same
  // shard may or may not have dismissed it for the seeded admin.
  await dismissWelcomeVideo(publicApi);

  try {
    await loginThroughUi(page, 'admin@demo.local', 'admin');
    await page.goto('/super-admin-settings/models-catalog');

    await page.getByRole('button', { name: /Create Model|Modell erstellen/ }).click();
    await page.getByRole('menuitem', { name: /OCR/ }).click();
    let dialog = page.getByRole('dialog');
    await dialog.getByTestId('model-catalog-name').fill(name);
    await dialog
      .getByRole('textbox', { name: /Display name|Anzeigename/ })
      .fill('E2E OCR');
    await expect(
      dialog.getByRole('combobox', { name: /Provider|Anbieter/ }),
    ).toHaveText('Mistral');
    await dialog.getByRole('button', { name: /^(Create|Anlegen)$/ }).click();
    await expect(dialog).toBeHidden();

    const created = await findCatalogModelByName(publicApi, name);
    expect(created).toMatchObject({
      type: 'ocr',
      provider: 'mistral',
      displayName: 'E2E OCR',
      isArchived: false,
    });
    const modelId = created!.id;

    await page.getByTestId(`model-catalog-edit-${modelId}`).click();
    dialog = page.getByRole('dialog');
    await dialog
      .getByRole('textbox', { name: /Display name|Anzeigename/ })
      .fill('E2E OCR renamed');
    await dialog.getByRole('checkbox', { name: /Archived|Archiviert/ }).check();
    await dialog.getByRole('button', { name: /Save|Speichern/ }).click();
    await expect(dialog).toBeHidden();

    await expect
      .poll(() => findCatalogModelByName(publicApi, name))
      .toMatchObject({ displayName: 'E2E OCR renamed', isArchived: true });

    await page.getByRole('tab', { name: /Archived|Archiviert/ }).click();
    await page.getByTestId(`model-catalog-delete-${modelId}`).click();
    await page.getByTestId('confirmation-confirm').click();
    await expect(page.getByTestId(`model-catalog-edit-${modelId}`)).toBeHidden();
    await expect
      .poll(() => findCatalogModelByName(publicApi, name))
      .toBeUndefined();
  } finally {
    await deleteCatalogModelByName(publicApi, name);
  }
});
