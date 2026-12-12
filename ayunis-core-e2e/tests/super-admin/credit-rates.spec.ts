import { login } from '../../src/clients/api/auth.client';
import {
  createCreditRate,
  creditRateEndpointStatuses,
  deleteCreditRate,
  listCreditRates,
} from '../../src/clients/api/credit-rates.client';
import { createMemberSession } from '../../src/factories/user.factory';
import { expect, test } from '../../src/fixtures/test';
import { loginAsSeededSuperAdmin } from '../../src/flows/super-admin.flow';

const DENIED = { list: 403, create: 403, update: 403, delete: 403 };

test('org admins and members are refused every credit-rate endpoint', async ({
  api,
  mail,
  publicApi,
}) => {
  const suffix = Date.now();
  await login(publicApi, 'admin@demo.local', 'admin');
  const creditRate = await createCreditRate(
    publicApi,
    `E2E Access ${suffix}`,
    750,
  );
  const { api: memberApi } = await createMemberSession(
    api,
    mail,
    `credit-rates-${suffix}`,
  );

  try {
    expect(await creditRateEndpointStatuses(api, creditRate.id)).toEqual(
      DENIED,
    );
    expect(await creditRateEndpointStatuses(memberApi, creditRate.id)).toEqual(
      DENIED,
    );

    const stored = await listCreditRates(publicApi);
    expect(stored).toContainEqual(creditRate);
    expect(stored.map(({ name }) => name)).not.toContain(
      `E2E denied ${creditRate.id}`,
    );
  } finally {
    await memberApi.dispose();
    await deleteCreditRate(publicApi, creditRate.id);
  }
});

test.describe('as the seeded super admin', () => {
  // Credit rates are platform-wide, so each run uses its own suffixed names.
  test.use({ storageState: { cookies: [], origins: [] } });

  test('creates, renames, revalues and deletes a credit rate; a taken name is refused on the name field', async ({
    page,
  }) => {
    const suffix = Date.now();
    const name = `E2E Rate ${suffix}`;
    const newName = `E2E Rate renamed ${suffix}`;

    await loginAsSeededSuperAdmin(page, '/super-admin-settings');
    await page.getByTestId('super-admin-nav-credit-rates').click();
    await expect(page).toHaveURL(/\/super-admin-settings\/credit-rates/);

    const items = page.getByTestId('credit-rate-item');
    const dialog = page.getByRole('dialog');

    await page.getByTestId('credit-rates-create').click();
    await dialog.getByTestId('credit-rate-form-name').fill(name);
    await dialog.getByTestId('credit-rate-form-credits-per-euro').fill('800');
    await dialog.getByTestId('credit-rate-form-submit').click();
    await expect(dialog).toBeHidden();
    await expect(items.filter({ hasText: name })).toContainText('800');

    await page.getByTestId('credit-rates-create').click();
    await dialog.getByTestId('credit-rate-form-name').fill(name);
    await dialog.getByTestId('credit-rate-form-credits-per-euro').fill('900');
    await dialog.getByTestId('credit-rate-form-submit').click();
    await expect(dialog.getByTestId('credit-rate-form-name')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(items.filter({ hasText: name })).toHaveCount(1);

    await items
      .filter({ hasText: name })
      .getByTestId('credit-rate-edit')
      .click();
    await dialog.getByTestId('credit-rate-form-name').fill(newName);
    await dialog.getByTestId('credit-rate-form-credits-per-euro').fill('950');
    await dialog.getByTestId('credit-rate-form-submit').click();
    await expect(dialog).toBeHidden();
    await expect(items.filter({ hasText: newName })).toContainText('950');

    await page.reload();
    await expect(items.filter({ hasText: newName })).toContainText('950');

    await items
      .filter({ hasText: newName })
      .getByTestId('credit-rate-delete')
      .click();
    await page.getByTestId('confirmation-confirm').click();
    await expect(items.filter({ hasText: newName })).toHaveCount(0);
  });
});
