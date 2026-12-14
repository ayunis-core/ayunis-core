import { login, markWelcomeVideoSeen } from '../../src/clients/api/auth.client';
import {
  createCreditRate,
  creditRateEndpointStatuses,
  deleteCreditRate,
  getOrgCreditRate,
  listCreditRates,
  setOrgCreditRate,
} from '../../src/clients/api/credit-rates.client';
import { requestOrgDeletion } from '../../src/clients/api/org-lifecycle.client';
import { createSuperAdminOrg } from '../../src/clients/api/super-admin-orgs.client';
import { createMemberSession } from '../../src/factories/user.factory';
import { expect, test } from '../../src/fixtures/test';
import { loginAsSeededSuperAdmin } from '../../src/flows/super-admin.flow';

const DENIED = {
  list: 403,
  get: 403,
  listOrgs: 403,
  create: 403,
  update: 403,
  delete: 403,
  getOrg: 403,
  setOrg: 403,
  unsetOrg: 403,
};

test('org admins and members are refused every credit-rate endpoint', async ({
  api,
  mail,
  org,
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
    expect(
      await creditRateEndpointStatuses(api, creditRate.id, org.orgId),
    ).toEqual(DENIED);
    expect(
      await creditRateEndpointStatuses(memberApi, creditRate.id, org.orgId),
    ).toEqual(DENIED);

    expect(await getOrgCreditRate(publicApi, org.orgId)).toEqual({
      creditRate: null,
    });
    const stored = await listCreditRates(publicApi);
    expect(stored).toContainEqual({ ...creditRate, orgCount: 0 });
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

  test('assigns a credit rate to an org, which its detail page lists until the org is set back to "None"; an assigned credit rate cannot be deleted', async ({
    page,
    publicApi,
  }) => {
    await login(publicApi, 'admin@demo.local', 'admin');
    await markWelcomeVideoSeen(publicApi);
    await page.context().addCookies((await publicApi.storageState()).cookies);
    const suffix = Date.now();
    const orgName = `E2E Credit rate org ${suffix}`;
    const org = await createSuperAdminOrg(publicApi, orgName);
    const creditRate = await createCreditRate(
      publicApi,
      `E2E Assigned rate ${suffix}`,
      850,
    );
    const orgCreditRatePath = `/api/super-admin/orgs/${org.id}/credit-rate`;
    const picker = page.getByTestId('org-credit-rate-select');
    const items = page.getByTestId('credit-rate-item');
    const item = items.filter({ hasText: creditRate.name });
    const orgsWithCreditRate = page.getByTestId('credit-rate-org');

    const pick = async (option: ReturnType<typeof page.getByTestId>) => {
      const saved = page.waitForResponse(
        (response) =>
          response.request().method() === 'PUT' &&
          new URL(response.url()).pathname === orgCreditRatePath,
      );
      await picker.click();
      await option.click();
      expect((await saved).ok()).toBe(true);
    };

    await page.goto(`/super-admin-settings/orgs/${org.id}?tab=subscriptions`);
    await expect(picker).toBeEnabled();
    await pick(
      page
        .getByTestId('org-credit-rate-option')
        .filter({ hasText: creditRate.name }),
    );
    await page.reload();
    await expect(picker).toContainText(creditRate.name);
    expect(await getOrgCreditRate(publicApi, org.id)).toEqual({
      creditRate,
    });

    await page.goto('/super-admin-settings/credit-rates');
    await expect(item.getByTestId('credit-rate-org-count')).toContainText('1');
    await item.getByTestId('credit-rate-link').click();
    await expect(page).toHaveURL(
      new RegExp(`/super-admin-settings/credit-rates/${creditRate.id}$`),
    );
    await expect(orgsWithCreditRate).toHaveCount(1);
    await page.goto(
      `/super-admin-settings/credit-rates/${creditRate.id}?page=2`,
    );
    await expect(page).toHaveURL(
      new RegExp(`/super-admin-settings/credit-rates/${creditRate.id}$`),
    );
    await expect(orgsWithCreditRate).toHaveCount(1);
    await orgsWithCreditRate.filter({ hasText: orgName }).click();
    await expect(page).toHaveURL(
      new RegExp(`/super-admin-settings/orgs/${org.id}`),
    );

    await page.goto('/super-admin-settings/credit-rates');
    await item.getByTestId('credit-rate-delete').click();
    await page.getByTestId('confirmation-confirm').click();
    await expect(item).toHaveCount(1);
    await page.reload();
    await expect(item).toHaveCount(1);

    await page.goto(`/super-admin-settings/orgs/${org.id}?tab=subscriptions`);
    await pick(page.getByTestId('org-credit-rate-option-none'));
    expect(await getOrgCreditRate(publicApi, org.id)).toEqual({
      creditRate: null,
    });

    await page.goto(`/super-admin-settings/credit-rates/${creditRate.id}`);
    await expect(page.getByTestId('credit-rate-orgs-empty')).toBeVisible();
    await expect(orgsWithCreditRate).toHaveCount(0);

    await page.goto('/super-admin-settings/credit-rates');
    await expect(item.getByTestId('credit-rate-org-count')).toContainText('0');
    await item.getByTestId('credit-rate-delete').click();
    await page.getByTestId('confirmation-confirm').click();
    await expect(item).toHaveCount(0);

    expect((await requestOrgDeletion(publicApi, org.id, orgName)).ok()).toBe(
      true,
    );
  });

  test('deleting an org removes its credit rate assignment and keeps the credit rate', async ({
    publicApi,
  }) => {
    await login(publicApi, 'admin@demo.local', 'admin');
    const suffix = Date.now();
    const orgName = `E2E Deleted credit rate org ${suffix}`;
    const org = await createSuperAdminOrg(publicApi, orgName);
    const creditRate = await createCreditRate(
      publicApi,
      `E2E Kept rate ${suffix}`,
      900,
    );

    try {
      await setOrgCreditRate(publicApi, org.id, creditRate.id);
      expect((await requestOrgDeletion(publicApi, org.id, orgName)).ok()).toBe(
        true,
      );

      expect(await listCreditRates(publicApi)).toContainEqual({
        ...creditRate,
        orgCount: 0,
      });
    } finally {
      await deleteCreditRate(publicApi, creditRate.id);
    }
  });
});
