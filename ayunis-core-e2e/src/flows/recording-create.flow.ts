import type { Page } from '@playwright/test';
import type { AudioFile } from '../clients/api/recordings.client';
import { expect } from '../fixtures/test';

/**
 * Creates a personal recording in the Recordings page's create dialog and
 * returns its id once its page is open. Without a name the name is left empty.
 */
export async function createRecordingInDialog(
  page: Page,
  audio: AudioFile,
  name?: string,
): Promise<string> {
  await page.goto('/recordings');
  await page.getByTestId('recording-create').first().click();
  await page.getByTestId('recording-create-audio').setInputFiles(audio);
  if (name) await page.getByTestId('entity-form-name').fill(name);
  await page.getByTestId('create-entity-submit').click();
  await expect(page.getByTestId('recording-page')).toBeVisible();
  return new URL(page.url()).pathname.split('/').pop()!;
}
