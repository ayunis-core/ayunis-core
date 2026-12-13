import type { Page } from '@playwright/test';
import type { SettableFeatureFlag } from '../clients/generated/ayunisCoreAPI.schemas';
import { expect } from '../fixtures/test';

/**
 * Picks a setting in a flag's select on the platform page or an org's
 * Features tab and waits until it is saved.
 */
export async function chooseFeatureFlagSetting(
  page: Page,
  flag: SettableFeatureFlag,
  setting: 'default' | 'inherit' | 'on' | 'off',
  savePathname: string,
): Promise<void> {
  const saved = page.waitForResponse(
    (response) =>
      response.request().method() === 'PUT' &&
      new URL(response.url()).pathname === savePathname,
  );
  await page.getByTestId(`feature-flag-${flag}-select`).click();
  await page.getByTestId(`feature-flag-option-${setting}`).click();
  expect((await saved).status()).toBe(204);
}
