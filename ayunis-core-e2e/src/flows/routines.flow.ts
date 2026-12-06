import type { Page } from '@playwright/test';
import { expect } from '../fixtures/test';

export function routineCard(page: Page, name: string) {
  // Routine names are user data, not translated copy.
  return page.getByTestId('routine-card').filter({
    has: page.getByTestId('routine-card-title').filter({ hasText: name }),
  });
}

/**
 * A model in the open routine model select. Model names are catalogue data,
 * not translated copy; the option shows the name without its provider
 * suffix, followed by the tier.
 */
export function routineModelOption(page: Page, displayName: string) {
  return page.getByRole('option', {
    name: displayName.replace(/\s*\([^()]*\)\s*$/, ''),
  });
}

const ROUTINE_PAGE_URL = /\/routines\/([0-9a-f-]{36})/;

/** Creates a routine from the blank dialog, which opens its page. Returns its id. */
export async function createBlankRoutine(
  page: Page,
  routine: { name: string; prompt: string },
): Promise<string> {
  await page.getByTestId('create-routine-menu').click();
  await page.getByTestId('create-routine-blank').click();
  await page.getByTestId('routine-form-name').fill(routine.name);
  await page.getByTestId('routine-form-prompt').fill(routine.prompt);
  await page.getByTestId('routine-form-submit').click();
  await expect(page).toHaveURL(ROUTINE_PAGE_URL);
  await expect(page.getByTestId('routine-detail')).toBeVisible();
  return ROUTINE_PAGE_URL.exec(page.url())?.[1] ?? '';
}
